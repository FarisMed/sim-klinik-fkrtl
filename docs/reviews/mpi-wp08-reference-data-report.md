# MPI-WP08.10E — Checkpoint Master Reference Data

Impor MPI-WP08.10 selesai pada 11 Desember 2026 di branch `feature/master-data-pasien`. Koneksi Prisma 5.22.0 mengonfirmasi target `sim_klinik_development.public` pada PostgreSQL 16.16 dan migration `20261211120000_patient_master_data` sudah diterapkan. Angka di bawah berasal dari log impor sebelumnya. Finalisasi ini menggunakan pemeriksaan file lokal.

## Hasil impor

| Tabel | Sumber | Valid | Sebelum | Baru | Diperbarui | Ditolak | Setelah | Aktif | Nonaktif |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `ref_provinces` | 38 | 38 | 0 | 38 | 0 | 0 | 38 | 38 | 0 |
| `ref_regencies` | 514 | 514 | 0 | 514 | 0 | 0 | 514 | 514 | 0 |
| `ref_districts` | 7.285 | 7.285 | 0 | 7.285 | 0 | 0 | 7.285 | 7.285 | 0 |
| `ref_villages` | 83.762 | 83.762 | 0 | 83.762 | 0 | 0 | 83.762 | 83.762 | 0 |
| `ref_occupations` | 108 | 108 | 0 | 108 | 0 | 0 | 108 | 108 | 0 |
| `ref_languages` | 8.278 | 49 | 0 | 49 | 0 | 0 | 49 | 49 | 0 |
| `ref_countries` | 249 | 249 | 0 | 249 | 0 | 0 | 249 | 249 | 0 |
| **Total** | — | **92.005** | **0** | **92.005** | **0** | **0** | **92.005** | **92.005** | **0** |

Impor sebelumnya mencakup validasi jumlah baris, format dan keunikan kode, kolom wajib, serta referensi induk wilayah. Dry-run setelah impor menghasilkan 0 sisipan dan 0 pembaruan. Database `sim_klinik_outpatient` tidak diakses. Finalisasi tidak menjalankan ulang impor, pengujian aplikasi, migration, atau operasi database.

## Sumber, transformasi, dan keterbatasan

| Dataset | Sumber dan versi | Lisensi atau ketentuan | Transformasi dan cakupan |
|---|---|---|---|
| Wilayah | Kepmendagri No. 300.2.2-2138 Tahun 2025, [manifest salinan `kemendagri-2025`](https://github.com/sandeeffendi/indonesia-administrative-area-data/blob/main/releases/kemendagri-2025.json) | CC BY 4.0 sebagaimana dinyatakan penyedia salinan. Atribusi kepada Kemendagri dan penyedia salinan. | Titik pada kode dan kode induk dihapus. Kode tetap string dengan panjang 2, 4, 6, dan 10 digit. Nama dipertahankan. Kabupaten dan kota dibedakan dari awalan nama. Tipe desa adat masuk ke tipe desa pada schema. Kode pos belum tersedia dari sumber yang dipakai dan tersimpan sebagai `NULL` untuk semua record desa dan kelurahan. |
| Pekerjaan | [Lampiran Permendagri No. 6 Tahun 2026, F-1.01 elemen 31](https://kependudukancapil.jakarta.go.id/wp-content/uploads/2026/05/Formulir-Permendagri-No-6-Tahun-2026.pdf#page=5) | Lampiran peraturan perundang-undangan, UU No. 28 Tahun 2014 Pasal 42 huruf b. | Transkripsi 108 kode dan nama kategori. Kode internal `DUK-<kode resmi>`, dengan urutan sesuai kode resmi. Titik-titik pada isian kategori Lainnya dihilangkan. |
| Bahasa | [IANA Language Subtag Registry](https://www.iana.org/assignments/language-subtag-registry/language-subtag-registry), `File-Date: 2026-11-30`, [BCP 47](https://www.rfc-editor.org/info/bcp47) | Registri publik IANA berdasarkan RFC 5646. Label tampilan dan endonim dikurasi secara lokal. | Dari 8.278 entri bertipe `language`, dipilih 49 subtag primer terdaftar untuk komunikasi pasien. Urutan menempatkan bahasa Indonesia dan bahasa daerah sebelum bahasa internasional. Nama asli yang belum tersedia dikosongkan. |
| Negara | ISO 3166-1 alpha-2 dari [pycountry 24.6.1](https://pypi.org/project/pycountry/24.6.1/) dan [Unicode CLDR 48.1.0](https://github.com/unicode-org/cldr-json/tree/48.1.0) | pycountry LGPL-2.1-or-later dan Unicode CLDR Unicode License v3. CSV disimpan lokal. | Gabungkan 249 kode resmi dan nama Inggris dari pycountry dengan nama Indonesia dari CLDR melalui alpha-2. Gunakan nama Inggris jika terjemahan kosong. Kode `ID` termasuk dalam hasil. |

`occupations.txt` berisi kode dan label kategori dari lampiran resmi yang termasuk dalam Permendagri No. 6 Tahun 2026. Berdasarkan Pasal 42 huruf b UU No. 28 Tahun 2014, peraturan perundang-undangan tidak memiliki hak cipta. Dasar tersebut berlaku untuk transkripsi lampiran dalam file ini. [JDIH BPK — Permendagri No. 6 Tahun 2026](https://peraturan.bpk.go.id/Details/357691/permendagri-no-6-tahun-2026-perubahan-atas-peraturan-menteri-dalam-negeri-nomor) · [JDIH Mahkamah Agung — UU No. 28 Tahun 2014](https://jdih.mahkamahagung.go.id/legal-product/uu-nomor-28-tahun-2014/download/dokumen#page=20)

## SHA-256 dan reproduksibilitas

Sumber diambil pada 11 Desember 2026. [Manifest proyek](../../apps/api/prisma/reference-data/manifest.json) mencatat URL sumber, waktu pengambilan UTC, dan checksum sumber serta hasil normalisasi.

| Berkas sumber | SHA-256 |
|---|---|
| `wilayah.csv` | `fb33c08f8e3270c38a7a12fb2775a125713395d31d459d28a477a2f5b620ef82` |
| `occupations.pdf` | `a310829b64f5e9fb5c1e083f52bdfd0770340612c9952bd6364a6f5bc03de0bd` |
| `registry.txt` | `8e63b8727190f7cf5749eab38213958292d08d81da84efadf252ad2186aad113` |
| `iso.json` | `f01b812b57fba9f31ff621bf33e7c7570a01964dbeb5be2167e94decf538c89f` |
| `territories.json` | `e3842894fa28f3cab24aba190d1edc93f6a96fab5d25ce6fe6094fe83427b061` |

| CSV UTF-8 hasil normalisasi | SHA-256 |
|---|---|
| `ref_provinces.csv` | `ee9e5b5aaca298c41aef1aa0888285e103856f1414134bbb7afc68b294c9a89d` |
| `ref_regencies.csv` | `953c62a803c3197c44f0d7d40a46c49e8be7a9a13ddac2a47d75c0f7c4e3ca62` |
| `ref_districts.csv` | `ca653d7bfa11d5620b01e46d4f7f38d2b444dc82678795cf9a400fdb52836b5d` |
| `ref_villages.csv` | `288ae6bf9082d3b9c7dee5484f4bdd4714db5d2309c8e12360cde329ea8341d6` |
| `ref_occupations.csv` | `2b4087c269b8a2de64145ffc533af25d53f3a4f9e4fa65ca9346f6b3c3a19976` |
| `ref_languages.csv` | `cf19a6efc93050cfef3fd7a010f2b903bbb42b3d9b133f3af3fe8364ae289dab` |
| `ref_countries.csv` | `6becaf47afdcad73af78a0c95ca6f27aeb732b55b5d19e1b125fdc7536c2f06b` |

`prepare.ts` memeriksa SHA-256 CSV wilayah sebelum normalisasi. URL unduh masih mengarah ke branch `main`, sehingga perubahan upstream dapat membuat unduhan gagal verifikasi. Agar pengambilan ulang dari checkout baru dapat direproduksi, URL wilayah perlu dikunci ke commit upstream yang memuat bytes dengan SHA-256 checkpoint atau ke arsip immutable dengan checksum yang sama. Untuk mereproduksi hasil dari salinan lokal, gunakan berkas sumber yang cocok dengan checksum di atas, termasuk snapshot IANA bertanggal 30 November 2026.

## Batas checkpoint

Ruang lingkup staging adalah skrip, transkripsi kategori pekerjaan, manifest, petunjuk, dan aturan ignore di `apps/api/prisma/reference-data/`, serta laporan ini. Direktori `raw/` dan `generated/` tetap diabaikan Git. Pemeriksaan staging mencakup ketiadaan kredensial, konfigurasi rahasia, backup database, dan data pasien. Schema Prisma, migration, backend, dan frontend tidak berubah.
