# Module Specification: `06-BIL` — Billing, Invoice & Payment

> **Document Status:** Approved Draft (Phase 1 — Module Specification)
> **Module Code:** `BIL`
> **Repository:** `sim-klinik-fkrtl`
> **Reference Documents:** `docs/blueprint.md`, `docs/architecture.md`, `docs/architecture-decisions.md`, `docs/database-schema.md`, `docs/technology-stack.md`, `docs/specs/01-core.md`, `docs/specs/02-pat.md`, `docs/specs/03-reg.md`, `docs/specs/04-cln.md`, `docs/specs/05-pha.md`
> **Last Updated:** December 2026

## 1. Business Requirements

Modul **`BIL`** mengelola rekapitulasi biaya layanan, penerbitan tagihan/invoice, pencatatan pembayaran di kasir, pembatalan/koreksi tagihan (*void*), serta pelaporan transaksi kasir pada **SIM Klinik Utama FKRTL**.

### 1.1 Tujuan Bisnis
* Mengakumulasikan seluruh komponen biaya layanan pasien secara otomatis dan akurat dari registrasi (`REG`), tindakan/konsultasi klinis (`CLN`), serta penyerahan obat farmasi (`PHA`).
* Mendukung berbagai skema penjamin (`SELF_PAY`, `BPJS`, `INSURANCE`) dan metode pembayaran (`CASH`, `DEBIT_CARD`, `CREDIT_CARD`, `QRIS`, `TRANSFER`, `BPJS_CLAIM`).
* Menjamin akuntabilitas keuangan melalui nomor invoice unik, pelacakan status pembayaran (`DRAFT`, `ISSUED`, `PARTIALLY_PAID`, `PAID`, `VOID`), serta *audit trail* penuh.

### 1.2 Aturan Bisnis Utama
1. **Nomor Invoice Unik:** Setiap invoice yang diterbitkan mendapatkan `invoice_number` berformat `INV-YYYYMMDD-XXXX` (`ADR-006`).
2. **Presisi Nilai Moneter:** Seluruh nilai uang (`subtotal_amount`, `discount_amount`, `total_amount`, `paid_amount`, `unit_price`, `total_price`, `amount`) menggunakan tipe `NUMERIC(15,2)` (`ADR-002`) dan dihitung secara konsisten di sisi *backend*.
3. **Konsistensi Status Pembayaran:** Status invoice diperbarui otomatis berdasarkan akumulasi pembayaran aktif:
   * `PAID` apabila `paid_amount >= total_amount` (dan `total_amount > 0`).
   * `PARTIALLY_PAID` apabila `0 < paid_amount < total_amount`.
   * `ISSUED` apabila invoice sudah diterbitkan namun belum ada pembayaran (`paid_amount = 0`).
4. **Larangan Hard Delete Tagihan & Pembayaran:** Invoice atau pembayaran yang sudah tercatat tidak boleh dihapus permanen; koreksi atau pembatalan dilakukan dengan mengubah status menjadi `VOID` disertai `void_reason` wajib dan dicatat pada `core_audit_logs` (`ADR-005`).
5. **Diskon & Penyesuaian Terotorisasi:** Pemberian diskon (`discount_amount`) tidak boleh melebihi `subtotal_amount` dan memerlukan izin khusus (`bil.discount.apply`).

## 2. Workflow Specification

### 2.1 Alur Penyusunan & Penerbitan Invoice
1. Sistem menghimpun item tagihan dari registrasi (`REG`), tindakan klinis (`CLN`), dan resep yang telah diserahkan (`PHA`) untuk kunjungan tertentu (`registration_id`).
2. Petugas kasir meninjau rincian item tagihan, menambahkan item manual bila diperlukan (dengan izin yang sesuai), menerapkan diskon bila ada, lalu menerbitkan invoice (`status = ISSUED`) dengan nomor `INV-YYYYMMDD-XXXX`.

### 2.2 Alur Pencatatan Pembayaran di Kasir
1. Kasir membuka invoice berstatus `ISSUED` atau `PARTIALLY_PAID`.
2. Kasir menginput metode pembayaran (`CASH`, `DEBIT_CARD`, `CREDIT_CARD`, `QRIS`, `TRANSFER`, `BPJS_CLAIM`), nominal `amount`, serta nomor referensi transaksi (wajib untuk non-tunai/klaim).
3. Dalam satu transaksi basis data (`prisma.$transaction`), backend:
   * Menyimpan catatan `bil_payments`.
   * Menghitung ulang `paid_amount` dan memperbarui `status` invoice (`PARTIALLY_PAID` atau `PAID`).
   * Mencatat peristiwa ke `core_audit_logs` (`action = CREATE`, `module = BIL`).

### 2.3 Alur Pembatalan / Void Invoice
1. Kasir/supervisor berwenang mengajukan *void* pada invoice dengan mengisi `void_reason`.
2. Backend mengubah status invoice menjadi `VOID`, mencatat `void_reason`, dan menulis entri ke `core_audit_logs` (`action = VOID`).

## 3. UI Specification

Antarmuka modul `BIL` berada di area `/kasir` menggunakan **Next.js + Tailwind CSS + shadcn/ui**:

1. **Daftar Tagihan & Kasir (`/kasir`):**
   * Daftar kunjungan/tagihan pasien dengan filter status (`DRAFT`, `ISSUED`, `PARTIALLY_PAID`, `PAID`, `VOID`), jenis penjamin (`SELF_PAY`, `BPJS`, `INSURANCE`), tanggal, dan pencarian No. Invoice / No. RM / Nama Pasien.
   * Ringkasan kas harian di bagian atas (*Total Tagihan Terbit*, *Total Pembayaran Diterima*, *Tunai vs Non-Tunai/Klaim*).

2. **Detail Invoice & Form Pembayaran (`/kasir/invoices/:id`):**
   * Rincian item biaya per sumber modul (`REG`, `CLN`, `PHA`) beserta kuantitas, harga satuan, dan subtotal.
   * Ringkasan *Subtotal*, *Diskon*, *Total Tagihan*, *Sudah Dibayar*, dan *Sisa Tagihan*.
   * Form *Catat Pembayaran* (metode bayar, nominal, no. referensi, catatan) serta tombol *Cetak Kwitansi / Invoice* dan *Void Invoice*.

## 4. Database Specification

Modul ini menggunakan dua tabel utama pada `docs/database-schema.md` (PostgreSQL 16+):

* **`bil_invoices`:** `id (UUID PK)`, `invoice_number (VARCHAR(25) UNIQUE)`, `registration_id (UUID FK -> reg_registrations.id)`, `patient_id (UUID FK -> pat_patients.id)`, `payer_type (VARCHAR(20))`, `subtotal_amount (NUMERIC(15,2))`, `discount_amount (NUMERIC(15,2) DEFAULT 0)`, `total_amount (NUMERIC(15,2))`, `paid_amount (NUMERIC(15,2) DEFAULT 0)`, `status (VARCHAR(20))`, `void_reason (TEXT NULL)`, `created_by (UUID FK -> core_users.id)`, `created_at`, `updated_at`.
* **`bil_invoice_items`:** `id (UUID PK)`, `invoice_id (UUID FK -> bil_invoices.id)`, `source_module (VARCHAR(15))` (`REG`, `CLN`, `PHA`), `source_id (UUID NOT NULL)`, `description (VARCHAR(200) NOT NULL)`, `quantity (NUMERIC(10,2) NOT NULL)`, `unit_price (NUMERIC(15,2) NOT NULL)`, `total_price (NUMERIC(15,2) NOT NULL)`, `created_at`.
* **`bil_payments`:** `id (UUID PK)`, `invoice_id (UUID FK -> bil_invoices.id)`, `payment_method (VARCHAR(25))`, `amount (NUMERIC(15,2))`, `reference_number (VARCHAR(80) NULL)`, `paid_at (TIMESTAMPTZ)`, `cashier_id (UUID FK -> core_users.id)`, `notes (TEXT NULL)`.

## 5. API Specification

Seluruh *endpoint* berada di bawah prefix `/api/v1/bil`:

| Method | Endpoint | Izin Minimum (`Permission`) | Fungsi Utama |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/bil/invoices` | `bil.invoice.read` | Daftar invoice dengan filter `status`, `payer_type`, `date`, `q` |
| `GET` | `/api/v1/bil/invoices/:id` | `bil.invoice.read` | Detail invoice, daftar item (`bil_invoice_items`), & riwayat pembayaran |
| `POST` | `/api/v1/bil/invoices/generate` | `bil.invoice.create` | Menyusun/mengsinkronkan tagihan dari `registration_id` (`REG`, `CLN`, `PHA`) |
| `POST` | `/api/v1/bil/invoices/:id/issue` | `bil.invoice.issue` | Menerbitkan invoice (`ISSUED`) & menghasilkan nomor `INV-YYYYMMDD-XXXX` |
| `POST` | `/api/v1/bil/invoices/:id/payments` | `bil.payment.create` | Mencatat pembayaran & memperbarui status pelunasan invoice |
| `POST` | `/api/v1/bil/invoices/:id/void` | `bil.invoice.void` | Membatalkan invoice (`VOID`) dengan `void_reason` wajib |
| `GET` | `/api/v1/bil/summary/daily` | `bil.report.read` | Ringkasan transaksi kasir harian per metode pembayaran & penjamin |

## 6. Security Specification

* **Kontrol Akses Berbasis Peran (RBAC):** Hanya peran kasir/keuangan (`CASHIER`, `SUPER_ADMIN` sesuai izin spesifik) yang dapat menerbitkan invoice, mencatat pembayaran, dan melakukan *void*.
* **Integritas Keuangan & Validasi Nominal:** Pembayaran wajib bernilai positif (`amount > 0`) dan tidak melebihi sisa tagihan yang belum terbayar (kecuali diatur khusus). Seluruh kalkulasi total dilakukan di *backend*.
* **Audit Trail (`ADR-005`):** Penerbitan invoice, setiap transaksi pembayaran, penerapan diskon, dan pembatalan (`VOID`) dicatat secara *append-only* pada `core_audit_logs`.

## 7. Testing Specification

1. **Unit Tests (`Vitest`):**
   * Kalkulasi `subtotal_amount`, `discount_amount`, `total_amount`, `paid_amount`, dan transisi status (`ISSUED` $\rightarrow$ `PARTIALLY_PAID` $\rightarrow$ `PAID`).
   * Validasi penolakan diskon melebihi *subtotal* dan pembayaran bernilai `<= 0`.

2. **Integration Tests (`Vitest` + `Supertest` + Test PostgreSQL):**
   * Menyusun tagihan dari registrasi, tindakan `CLN`, dan obat `PHA`, menerbitkan nomor `INV-YYYYMMDD-XXXX`, mencatat pembayaran parsial lalu pelunasan penuh, dan memverifikasi status menjadi `PAID` serta tercatat di `core_audit_logs`.
   * Menguji *void* invoice tanpa `void_reason` (`400 Bad Request`) dan dengan `void_reason` (`200 OK`).

3. **E2E Tests (`Playwright`):**
   * Alur kasir membuka tagihan pasien di `/kasir` $\rightarrow$ menerbitkan invoice $\rightarrow$ mencatat pembayaran tunai/QRIS $\rightarrow$ status berubah menjadi `PAID` dan muncul pada ringkasan harian.

## 8. Acceptance Criteria

Modul `06-BIL` dinyatakan selesai dan siap disetujui apabila seluruh kriteria berikut terpenuhi:

* [ ] Tagihan dapat dihimpun dari registrasi, tindakan klinis (`CLN`), dan penyerahan obat (`PHA`) dengan nomor invoice unik `INV-YYYYMMDD-XXXX`.
* [ ] Pembayaran dapat dicatat dengan berbagai metode (`CASH`, `DEBIT_CARD`, `CREDIT_CARD`, `QRIS`, `TRANSFER`, `BPJS_CLAIM`) dan memperbarui status invoice (`ISSUED`, `PARTIALLY_PAID`, `PAID`) secara akurat.
* [ ] Pembatalan invoice (`VOID`) mewajibkan alasan dan tercatat pada `core_audit_logs`.
* [ ] Ringkasan transaksi kasir harian tampil akurat tanpa mengganggu performa transaksi utama.
* [ ] Seluruh *unit test* dan *integration test* modul `BIL` lulus menggunakan data *dummy*.