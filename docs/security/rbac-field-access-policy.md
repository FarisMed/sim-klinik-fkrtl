# rbac-field-access-policy.md

| Metadata | Nilai |
|---|---|
| Versi | 1.0 |
| Tanggal | 2026-12-08 |
| Baseline | cf666107db23de2c7ecae52ddf75996917450268 |
| Status | Draf teknis untuk penelaahan independen |
| Scope | Phase 2B.0.5, audit dan desain |
| Dokumen terkait | [Master blueprint](../security/RBAC-MASTER-BLUEPRINT.md) |
| Bukti | Snapshot Git baseline dan referensi lini dalam dokumen terkait |
| Persetujuan | Prinsip WP-05 disetujui menurut catatan pemilik |
| Batas | Pemeriksaan statis. Tidak ada pengujian TO-BE yang dijalankan. |

Gunakan serializer allowlist di server untuk list/detail/search/export dan respons mutasi. Input DTO, relasi Prisma dan response DTO punya fungsi berbeda. Kontrak berikut menentukan keluarga proyeksi. Daftar field lengkap per respons masih harus diselesaikan dan diuji.

| ID | Boleh | Kondisi / ditahan |
|---|---|---|
| FP-CORE | ID sesi/pengguna yang relevan, display role, kode unit, timestamp aksi audit | Token hanya via kontrak auth. Audit metadata/IP dan entitas sensitif memerlukan izin investigasi. |
| FP-PAT | Referensi pasien dan nama untuk intake/perawatan yang sah | NIK/BPJS hanya sesuai tujuan dan dimasking saat memadai. CASHIER/PHARMACY melihat referensi transaksi minimal. |
| FP-REG | Referensi antrean, waktu, unit, state, referensi pasien | Payer sesuai kebutuhan; identitas sensitif dan klinis dirujuk melalui policy domain. |
| FP-CLN | Ringkasan atau rekam relevan bagi care team; asesmen sesuai kompetensi | Diagnosis, SOAP, addendum dan obstetri dibatasi tujuan dan scope. |
| FP-PHA | Status order/dispense dan item minimum; stok untuk lokasi tertugaskan | Harga beli, catatan resep dan identitas pasien diberi grant khusus. |
| FP-BIL | ID invoice, item tarif, total, status, bukti pembayaran minimum | MANAGEMENT hanya agregat; jangan sertakan SOAP, diagnosis dan NIK. |
| FP-INT-BPJS | Receipt, state, kode hasil, referensi operasional teredaksi | Tidak ada raw payload, token atau identitas penuh pada log browser. |
| FP-INT-SS | Receipt, tipe resource, status, waktu dan correlation ID | Bundle, payload outbox dan identifier upstream ditahan dari browser operasional. |
| FP-BI | Metrik agregat, periode dan dimensi diizinkan | Suppress kelompok kecil dan hasil differencing. Terapkan pada CSV. |

Kesalahan mengembalikan kode stabil dan correlation ID anonim. Hindari echo payload, identifier sensitif, SQL, stack trace dan detail upstream. Audit evidence dan limit tetap tercatat di [audit domain](rbac-domain-service-audit.md).
