# Master referensi pasien

Jalankan perintah dari `apps/api` dengan Node.js 22 dan Prisma Client 5.22.0 yang sudah tersedia di proyek.

```powershell
node -r ts-node/register prisma/reference-data/prepare.ts all --download
node -r ts-node/register prisma/reference-data/import.ts all --validate
node -r ts-node/register prisma/reference-data/import.ts all --dry-run
node -r ts-node/register prisma/reference-data/import.ts all
```

Sebelum dry-run atau impor aktual, isi variabel lingkungan `REFERENCE_DATABASE_URL` dengan URL PostgreSQL yang secara eksplisit menunjuk ke `sim_klinik_development` dan schema `public`. Simpan kredensial di lingkungan lokal. Skrip memeriksa database dan schema melalui koneksi Prisma, serta memeriksa migration `20261211120000_patient_master_data`.

Kedua skrip menerima pilihan `all`, `wilayah`, `pekerjaan`, `bahasa`, atau `negara`. Gunakan `prepare.ts` tanpa `--download` untuk memakai kembali berkas sumber lokal beserta tanggal pengambilannya. Jika satu kelompok sumber gagal diperoleh, jalankan impor untuk kelompok yang berhasil disiapkan. Mode `--validate` bekerja tanpa koneksi database. Dalam laporan dry-run, `inserted` dan `updated` adalah estimasi perubahan, sedangkan `after`, `active`, dan `inactive` menunjukkan kondisi aktual saat dry-run.

File `raw/` dan CSV UTF-8 dalam `generated/` disimpan secara lokal dan diabaikan Git. `manifest.json` merekam jumlah baris, URL, versi, tanggal unduh, SHA256, dan ketentuan penggunaan. Rilis wilayah berasal dari [salinan Kemendagri yang dapat ditelusuri](https://github.com/sandeeffendi/indonesia-administrative-area-data/blob/main/releases/kemendagri-2025.json). Kode pos baru disimpan sebagai NULL karena pekerjaan ini memakai sumber wilayah tanpa kode pos. Jika sudah ada kode pos pada record, CSV dengan nilai kosong mempertahankan nilai tersebut. Desa adat masuk ke tipe desa sesuai tipe yang tersedia di schema.

`occupations.txt` adalah transkripsi kategori F-1.01 elemen 31 dari [lampiran Permendagri 6 Tahun 2026](https://kependudukancapil.jakarta.go.id/wp-content/uploads/2026/05/Formulir-Permendagri-No-6-Tahun-2026.pdf#page=5). Anak yang belum bersekolah atau belum bekerja dapat memakai kategori resmi Belum/Tidak Bekerja. Pelajar memakai Pelajar/Mahasiswa. Pemilihan bahasa mencakup subtag primer yang diperiksa terhadap registri IANA pada saat penyiapan. Jumlah sumber bahasa pada manifest merujuk pada entri bertipe `language`.

Importer memvalidasi kelompok terpilih sebelum koneksi dan memproses wilayah menurut urutan induk. Operasi aktual menggunakan transaksi dan batch berparameter. Kode baru dimasukkan dengan status aktif bawaan, kode yang berubah diperbarui, dan kode yang cocok dilewati. Status aktif pada record existing dipertahankan. Kesalahan validasi membatalkan kelompok terpilih sebelum penulisan. Kesalahan database menggulung balik transaksi impor.
