# MPI-WP08.7 — Review draf migration SQL

## Hasil MPI-WP08.8

Migrasi [patient master data](../../apps/api/prisma/migrations/20261211120000_patient_master_data/migration.sql) diterapkan pada `sim_klinik_development` di PostgreSQL 16.16. Prisma melaporkan 16 migration dan tidak menemukan perbedaan antara database hasil migrasi dan datamodel. Draf di bawah ini adalah rekaman review SQL Prisma, sedangkan file migration berisi SQL yang diterapkan.

- `PatPatient.fullName` memakai `VARCHAR(160)` dan `PatPatient.phone` memakai `VARCHAR(32)`, sesuai DTO existing. Tiga perubahan tipe ENUM dikerjakan melalui konversi di tempat tanpa penghapusan kolom.
- Pemeriksaan target menemukan nol pasien dan nol identitas dengan NIK di luar format. Karena tidak ada pasien historis, backfill tidak diperlukan pada target ini. SQL berhenti secara atomik jika diterapkan pada baseline yang sudah berisi pasien sampai backfill historis disiapkan.
- Migrasi memasang indeks unik parsial, validasi format dan antar-kolom, FK gabungan untuk hierarki wilayah, serta trigger untuk nomor JKN 13 digit pada perubahan kepesertaan dan jenis penjamin. Kode induk wajib saat kode wilayah anak diisi. Kode negara opsional, dengan `ID` hanya untuk WNI saat kode diisi. Status `DECEASED` dan tanggal meninggal harus konsisten.
- Backup development dibuat sebelum penerapan. Inventaris dump diperiksa dan migrasi dilatih dengan `ROLLBACK`. Pemulihan dari backup belum diuji. Database terlindungi tidak diakses.

## Review draf awal

Draf [SQL hasil Prisma](./mpi-wp08-migration-draft.sql) dibuat dengan Prisma 5.22.0 dari datamodel commit `8d8b3fb5c4829065a26160f6b97b84e8375008fa` ke datamodel working tree di branch `feature/master-data-pasien`. Kedua sumber diff berupa file schema. Target tahap berikutnya adalah `sim_klinik_development`. Status draf **terblokir untuk eksekusi**.

## Temuan review

| Temuan | Dampak dan perubahan yang diperlukan |
|---|---|
| Prisma menghapus dan membuat ulang `gender`, `blood_type`, dan `rhesus`. | Tiga kolom berisiko kehilangan nilai dan penambahan ulang `gender NOT NULL` gagal pada tabel berisi baris. Inventarisasi nilai, setujui pemetaan setiap nilai di luar ENUM, lalu ganti operasi tersebut dengan konversi di tempat memakai `ALTER COLUMN ... TYPE ... USING`. Pertahankan null pada darah dan rhesus. |
| `mrn`, `full_name`, `phone`, dan `email` dipersempit. | Hitung baris yang melebihi batas 20, 160, 32, dan 100 karakter. Selesaikan pengecualian tanpa pemotongan otomatis. Batas nama dan telepon diselaraskan dengan DTO existing. |
| Draf langsung menerapkan default `ACTIVE`, `WNI`, dan `false` pada status, kewarganegaraan, dan penanda identitas sementara. | Tambahkan kolom secara bertahap. Backfill berdasarkan status aktif existing, bukti kematian, sumber kewarganegaraan, dan klasifikasi identitas sementara yang disetujui. Selesaikan baris yang belum terklasifikasi sebelum memasang `NOT NULL` dan default untuk penulisan berikutnya. |
| FK audit baru membaca kolom existing pada `pat_patients`. | Hitung `created_by` dan `updated_by` non-null yang tidak cocok dengan `core_users.id`. Pertahankan jejak audit saat merekonsiliasi referensi sebelum memasang FK. |
| `birth_date` menjadi nullable. | Jalur pembuatan pasien perlu menerima tanggal kosong untuk identitas sementara. Laporan BI perlu menangani tanggal lahir null sebelum aplikasi mulai menulisnya. |
| `PatientIdentityType` dibuat tanpa konversi kolom existing. | Pertahankan `pat_patient_identities.identity_type` sebagai teks sampai inventaris nilai historis dan pemeriksaan benturan pasangan tipe serta nomor selesai. Rekonsiliasi `SATUSEHAT_IHS`, panjang nomor, dan duplikat lintas pasien sebelum backfill `ihs_patient_id`. |

Diff juga membuat sembilan tabel, 13 tipe ENUM, 24 indeks biasa, tiga indeks unik, dan 20 FK dengan `RESTRICT`. Tabel existing yang diubah oleh DDL adalah `pat_patients`. ID dan kolom FK yang merujuk ke ID existing mempertahankan tipe fisik baseline.

## SQL tambahan sebelum persetujuan eksekusi

| Aturan | Bentuk SQL untuk migration yang ditinjau |
|---|---|
| Satu penjamin default aktif dan satu penanggung jawab utama aktif per pasien | Dua indeks unik parsial pada `patient_id`, dengan predikat `is_active AND is_default` dan `is_active AND is_primary`. |
| Konsistensi wilayah | Validasi rantai provinsi hingga desa untuk kombinasi kode yang diisi. Tegakkan juga saat induk wilayah berubah. Kebijakan untuk kode induk kosong perlu ditetapkan. |
| NIK, KK, dan NIK ibu | `CHECK` format 16 digit untuk nilai yang diisi. Pada tabel identitas, beri kondisi berdasarkan `identity_type = 'NIK'`. |
| Nomor peserta BPJS | Validasi lintas tabel berdasarkan klasifikasi JKN pada `CorePayer`. Setujui format nomor dan tangani perubahan tipe penjamin sebelum menetapkan constraint. |
| Periode kepesertaan | `CHECK` bahwa `valid_from <= valid_until` saat kedua tanggal tersedia. |
| Status pasien dan kematian | `CHECK` setelah kebijakan untuk riwayat meninggal tanpa tanggal pasti disepakati dan data telah direkonsiliasi. |
| Penanggung jawab merujuk ke dirinya sendiri | `CHECK` bahwa `related_patient_id` berbeda dari `patient_id` saat terisi. |
| Telepon kontak darurat aktif | `CHECK` bahwa telepon terisi dan tidak hanya berisi spasi ketika `is_active AND is_emergency_contact`. |
| Kewarganegaraan dan negara asal | `CHECK` setelah kebijakan kode `ID` serta kewajiban kode negara untuk WNA disepakati. |

Sebelum eksekusi, cocokkan schema fisik target dengan baseline, jalankan pemeriksaan data secara read-only, setujui pemetaan dan backfill, lalu tinjau ulang SQL hasil revisi. Pertimbangkan durasi lock pada `pat_patients` ketika konversi tipe serta validasi FK. Review ini memakai diff statis. Database, 15 migration existing, dan kode aplikasi tidak diubah.
