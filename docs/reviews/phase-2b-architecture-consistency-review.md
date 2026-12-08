# phase-2b-architecture-consistency-review.md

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

| ID | Bukti AS-IS | Resolusi desain | Dampak skema/workflow/keamanan | Uji dan dependensi | Status |
|---|---|---|---|---|---|
| AC-01 | roles.guard.ts:16 metadata kosong lolos | Registry eksplisit dan fail closed | Policy aplikasi; hentikan route tanpa policy | PERM, inventaris route | Desain ditetapkan |
| AC-02 | reg.service.ts:421, cln.service.ts:350 mengaitkan state | Queue DONE independen; clinical sign final; completion eksplisit | State dan ownership independen, alur operasional perlu parameter | STATE, BP-04 | Terbuka |
| AC-03 | cln.service.ts:323 membaca sebelum transaksi | CAS owner/state dalam transaksi, signed artifact utuh | Pertimbangkan versi record dan audit atomik | CONC, CLN | Desain ditetapkan |
| AC-04 | Dashboard key user dan fan-out | Key otorisasi, filter request, batalkan dan tolak hasil lama | Versi sesi, cache terisolasi | SESSION, UI | Desain ditetapkan |
| AC-05 | pha.service.ts:330 dan bil.service.ts:388 | Maker-checker, alasan dan state dalam transaksi | Lokasi stok, approval, reversal; workload internal terpisah | SOD, BP-01, BP-06 | Terbuka |
| AC-06 | int-ss.service.ts:242 raw FHIR bundle | Receipt minimal dan scope rantai objek | Worker hanya scope SYSTEM, log teredaksi | SS, BPJS | Desain ditetapkan |
| AC-07 | bi.service.ts:116,233 | Suppression cross-output dan sanitasi CSV | Perlu definisi ambang dan differencing | PRIV, EXPORT, BP-03 | Terbuka |
| AC-08 | auth-session.service.ts:58,78 rotasi vs revoke | Revokasi identitas stabil, CAS aktif dan reject stale | Perlu kontrak revokasi konkurensi | SESSION/CONC | Desain ditetapkan |

Desain ditetapkan berarti kontrol teknis konsisten pada tingkat yang dicatat, dengan validasi implementasi tertunda. Detail kontrak lintas objek, eligibility, simulasi lifecycle dan runtime alias belum ditutup.

## Keputusan teknis Phase 2B.0.6

| Konflik | Resolusi teknis | Dependensi dan batas |
|---|---|---|
| AC-02 · Completion | Queue transition hanya menulis RegQueue. Clinical completion berarti encounter final ditandatangani pemilik yang aktif, assignment masih sah, data wajib sesuai jenis layanan, dan tidak ada konflik versi. Addendum mempertahankan finalitas. Setelah itu, operasi yang berwenang boleh menyelesaikan registrasi secara eksplisit jika checklist administratif unit terpenuhi. Proses billing, dispensing lanjutan yang sah dan integrasi dapat tetap terbuka berdasarkan state masing-masing dan status registrasi COMPLETED tidak mencabut scope yang masih sah. Kunjungan yang tidak terjadi memakai cancellation dengan alasan. | State RegQueue, ClnEncounter, dan RegRegistration yang ada dapat merepresentasikan pemisahan ini. Jika pelaporan perlu timestamp/actor completion administratif yang tahan audit, gunakan event khusus atau perluas schema. Kriteria checklist dan pengecualian menurut jenis layanan tetap BP-04. Uji STATE-01. |
| AC-05 · Approval | Evaluasi penyesuaian stok dengan rule version dari server berdasarkan arah/nominal perubahan, kategori barang, lokasi, anomali dan kewenangan. Policy tidak tersedia atau input klasifikasi tidak lengkap masuk review atau fail closed. Pemohon tidak boleh menyetujui request sendiri. Approval terikat lokasi, batch, kuantitas, versi dan reason. Saat commit, lock record terkait dalam urutan tetap, revalidasi grant dan approval, apply sekali, dan audit aktor asal serta approver. Void hanya invoice belum dibayar, dengan grant khusus dan alasan. Pembayaran yang sudah tercatat dikoreksi dengan transaksi reversal/refund terpisah, plafon terhadap saldo yang dapat dikembalikan, idempotency key, maker-checker dan ledger yang mempertahankan pembayaran awal. | Adjustment approval dan refund ledger memerlukan ekstensi dan migrasi. Batas risiko dan eligibility BP-01/BP-06 tetap konfigurasi. Pertahankan lock, FEFO, idempotency dan reconciliation yang ada. Uji SOD-01, PHA-01, BIL-01, CONC-01. |
| AC-07 · Aggregate privacy | MANAGEMENT mengakses dataset/agregat yang telah diotorisasi. Gunakan dimensi dan periode yang dibatasi, minimum group size berdasarkan jumlah pasien unik, primary suppression untuk cell langka, complementary suppression pada total/subtotal yang dapat mengungkap cell tersembunyi, dan aturan yang sama pada CSV. Batasi kombinasi filter dan granularity waktu, normalisasi query ekuivalen, serta evaluasi irisan dan selisih terhadap rilis sebelumnya untuk principal/facility/dataset. Jika kombinasi tidak dapat dilindungi, tolak atau sajikan rollup yang lebih lebar. Grant export terpisah dan audit query canonical serta versi policy. | Threshold dan budget BP-03 belum ditentukan. Rollup statis dapat diterapkan di aplikasi; release ledger lintas sesi memerlukan penyimpanan persisten bila query fleksibel dipertahankan. Uji PRIV-01 dan EXPORT-01. |

Kerangka tiga konflik ditetapkan. Parameter operasional yang belum disahkan dan bukti implementasi tetap menjadi batas penerapan. Skenario berikut menjelaskan desain usulan, tanpa menambah state atau migration pada repositori.

## WS-07 · Status desain dan dependensi

| Konflik | Klasifikasi setelah closure |
|---|---|
| AC-01 | Desain fail closed ditentukan; registry permission membutuhkan implementasi. |
| AC-02 | Desain state dipisahkan. Checklist completion unit perlu owner configuration; route dan izin completion perlu implementasi. Tambahkan migration hanya bila state/audit terstruktur membutuhkan storage baru. |
| AC-03 | Boundary signed record dan CAS ditentukan. Versi formal, transfer ledger dan retainability parent record dapat memerlukan schema extension/migration. |
| AC-04 | Epoch sesi/permission dan invalidasi ditentukan; membutuhkan implementasi dan verifikasi perilaku browser. |
| AC-05 | Pemisahan tugas, transaksi dan fail closed ditentukan. Approval/refund ledger butuh schema dan migration. Threshold/eligibility perlu konfigurasi. |
| AC-06 | Receipt minimal dan resolver tipe/source ditentukan. Eligibility outbox dan canonical dedup/reconcile ditetapkan pada lampiran WS-06. Dukungan schema dan eksekusi adapter masih diperlukan. |
| AC-07 | Suppression inti dan complementary suppression ditentukan. Angka/budget konfigurabel. Rilis dinamis lintas sesi mungkin memerlukan ledger dan migrasi. |
| AC-08 | Race lama dianalisis. Desain harus memiliki proof revocation yang tetap sah bagi intent logout saat hash berganti, dan strategi serialization/fencing untuk cookie lama yang dapat menghapus cookie sesi baru. Pilihan kontrak wire lintas tab belum final. |

Material blocker desain yang tersisa: kontrak revocation proof/cookie fencing lintas sesi, penguncian daftar proyeksi nested/conditional per route. Dependency schema, migration, dan implementasi dicatat sebagai pekerjaan masa depan.
