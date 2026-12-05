# Panduan Migrasi Database SIM Klinik

Dokumen ini menjelaskan migrasi Prisma di `apps/api/prisma/migrations`. Migrasi pertama (`20261203000000_initial_schema`) dibuat dari schema Prisma pada `main` sebelum PR modul backend. Migrasi berikutnya menambah tabel outbox dan mapping SATUSEHAT.

## Instalasi baru

1. Siapkan PostgreSQL kosong dan `DATABASE_URL` yang menunjuk ke database tersebut.
2. Dari `apps/api`, jalankan:

   ```bash
   npx prisma migrate deploy
   npx prisma migrate status
   npx prisma generate
   npx prisma db seed
   ```

3. Pastikan `migrate status` melaporkan schema up to date, lalu jalankan build API dan smoke/UAT yang sesuai. Jangan menjalankan `migrate reset` pada database yang berisi data.

## Database yang sudah memiliki tabel tetapi belum memiliki riwayat Prisma Migrate

Migrasi baseline berfungsi mencatat schema lama sebagai migrasi yang sudah diterapkan; **`migrate resolve` tidak membuat atau memperbaiki tabel**. Jangan jalankan langkah baseline secara membabi buta.

1. Ambil backup database dan uji pemulihannya. Kerjakan dulu pada salinan/staging, bukan pada produksi.
2. Pastikan database dapat dijangkau dan buat file sementara berisi schema baseline yang tepat untuk database tersebut. Untuk database yang dibangun dari versi `main` sebelum PR fitur modul, sumber baseline adalah schema pada commit `main` yang menjadi dasar PR ini. Jangan mengambil schema terbaru yang sudah mencakup perubahan setelah baseline sebagai snapshot lama.
3. Bandingkan database aktual dengan schema baseline. Contoh:

   ```bash
   npx prisma migrate diff \
     --from-url "$DATABASE_URL" \
     --to-schema-datamodel /tmp/schema-baseline.prisma \
     --script
   ```

   Perintah yang mengeluarkan SQL perubahan menandakan ada drift. Tinjau hasilnya dan rekonsiliasi terlebih dahulu; **jangan** menandai baseline applied selama skema aktual belum cocok. Output kosong berarti tidak ditemukan perbedaan oleh Prisma, tetapi tetap verifikasi data, constraint, index, extension, dan objek database yang dikelola di luar Prisma.

4. Hanya setelah backup dan verifikasi kecocokan schema, catat baseline lama sebagai applied, kemudian jalankan migrasi baru:

   ```bash
   npx prisma migrate resolve --applied 20261203000000_initial_schema
   npx prisma migrate deploy
   npx prisma migrate status
   ```

5. Verifikasi record aplikasi yang sudah ada tetap utuh serta tabel baru tersedia. Jika schema/database berasal dari versi lain, gunakan baseline yang sesuai versi tersebut atau buat rencana migrasi/reconciliation khusus. Jangan menghapus tabel untuk memaksa deploy.

## Penggantian invoice VOID

Migrasi `20261205004000_allow_void_invoice_replacement` mempertahankan riwayat invoice `VOID` dan membatasi satu invoice aktif per registrasi dengan indeks unik parsial PostgreSQL. Setelah invoice lama di-void, penyerahan obat dapat otomatis menerbitkan invoice pengganti berisi obat yang sudah diserahkan. Kasir juga dapat menerbitkan pengganti melalui **Generate Invoice** jika registrasi belum memiliki invoice aktif.

Deploy migrasi dan API yang sesuai dalam satu jendela rilis. Setelah invoice pengganti tercatat, versi lama yang mengasumsikan satu invoice sepanjang riwayat registrasi tidak boleh digunakan kembali tanpa rencana pemulihan data.

## Pengujian lokal

CI memvalidasi instalasi baru dengan menerapkan seluruh migrasi pada PostgreSQL disposable, menjalankan integration test PHA/BIL, dan membandingkan database hasil migrasi dengan schema Prisma. CI juga membuat schema terisolasi yang meniru database existing tanpa riwayat Prisma: baseline diterapkan, satu record sintetis dibuat, baseline ditandai applied, lalu migrasi lanjutan dijalankan; record harus tetap ada dan schema akhir harus cocok dengan Prisma. Ini menguji prosedur teknis pada snapshot baseline, bukan kecocokan database klinik yang sebenarnya.

Integration test layanan PHA/BIL menggunakan transaksi PostgreSQL dan menghapus fixture buatannya. Skrip menolak berjalan kecuali host adalah loopback dan nama database berakhiran `_test`. Buat database disposable, deploy seluruh migrasi, lalu jalankan:

```bash
DATABASE_URL='postgresql://USER:PASSWORD@127.0.0.1:5432/simklinik_fresh_test?schema=public' \
  npm run test:integration
```

Tes saat ini memeriksa FEFO dan mutasi stok, audit, agregasi invoice dari obat yang telah diserahkan, idempotensi pembuatan invoice, pembayaran parsial/lunas, void, dan persaingan pembayaran. Tes bukan pengganti UAT atau pengujian migrasi pada salinan database produksi.

## Praktik operasional

- Gunakan `prisma migrate deploy` untuk database staging/produksi; hindari mencampurnya dengan `prisma db push` pada database yang sama setelah migrasi dikelola oleh Prisma Migrate.
- Jalankan migrasi melalui pipeline rilis yang memiliki backup, persetujuan, log, dan rencana pemulihan.
- Jangan menyimpan credential/database URL di repo atau log CI.
- Uji migrasi pada PostgreSQL dengan versi yang sama seperti target.
