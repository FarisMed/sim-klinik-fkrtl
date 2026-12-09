# Ekspor transaksi ke aplikasi keuangan

Administrator dapat mengunduh paket dari **Kasir**, **Farmasi**, atau **BI** menggunakan filter periode WIB, ruang lingkup data, dan cakupan riwayat. Endpoint API adalah `GET /api/v1/finance/exports/csv`, dengan parameter `from` dan `to` berformat `YYYY-MM-DD`, `scope=OPERATIONAL|SYNTHETIC`, dan `history=TRANSACTIONS|BASELINE|BOTH`. Aplikasi BI tetap menyediakan laporan agregatnya.

Paket ZIP berisi lima CSV UTF-8 dengan pemisah koma, header berbahasa teknis, desimal titik tanpa pemisah ribuan, mata uang IDR, dan timestamp UTC. Filter tanggal menggunakan awal dan akhir hari Asia/Jakarta. Satu permintaan membaca semua dataset pada snapshot database yang sama. Paket mencakup maksimal 31 hari dan 25.000 baris transaksi. Server mengembalikan kesalahan jika melebihi batas, supaya paket tidak terpotong diam-diam.

| CSV | Grain | Kolom nominal dan kegunaan |
|---|---|---|
| `invoices.csv` | Satu penerbitan, penyesuaian, pembatalan, atau baris awal per tagihan | `net_billed_idr` adalah perubahan nilai neto. Bruto, diskon, dan pajak juga merupakan nilai bertanda per event. |
| `invoice_lines.csv` | Satu penambahan, pembalikan, atau baris awal per rincian biaya | `line_gross_idr` mengalokasikan komponen tarif dan unit layanan. Ini adalah rincian bruto dari tagihan, sehingga total ini tidak boleh dibukukan kembali bersama total neto. |
| `payments.csv` | Satu transaksi pembayaran; pembayaran parsial tetap berdiri sendiri | `received_idr` adalah nominal yang tercatat. Kolom penjamin terpisah dari metode bayar. Referensi EDC/QRIS/transfer disertakan jika berupa token tunggal yang lolos filter privasi. Referensi berupa 13 atau 16 digit polos disembunyikan. |
| `stock.csv` | Satu mutasi farmasi per barang dan batch | `inventory_value_change_idr` adalah kuantitas bertanda dikali harga beli batch. `dispensed_cost` adalah estimasi biaya obat yang diserahkan, bukan total seluruh mutasi. Baris tanpa harga yang diketahui memakai nilai kosong dan `cost_basis=UNKNOWN`. |
| `control.csv` | Satu baris per CSV transaksi | `row_count`, total nominal yang diketahui, jumlah nominal kosong, periode, mode riwayat, dan ID ekspor. Total setiap file diperiksa terpisah. |

## Impor dan rekonsiliasi

- Gunakan `event_id` sebagai kunci idempotensi. `source_id` tetap sama untuk transaksi asal dan koreksinya, sehingga hanya menjadi kunci penelusuran. `invoice_id` menghubungkan baris tarif dan pembayaran ke sumber tagihan.
- Impor transaksi harian dengan `TRANSACTIONS`. Pembatalan invoice dan penghapusan baris biaya menghasilkan event balik. Penyesuaian neto di header ditulis sebagai selisih sehingga invoice tidak diposting dua kali.
- Mode `BASELINE` berisi snapshot tagihan yang masih berlaku, pembayaran yang tersedia, dan mutasi stok sebelum migrasi. Riwayat perubahan invoice sebelum migrasi tidak tersedia. Nilai historis stok yang dapat dihitung memakai harga batch saat backfill dan perlu direkonsiliasi. Impor baseline hanya setelah Finance mencocokkannya dengan catatan yang telah ada. Mode `BOTH` menggabungkan keduanya untuk rekonsiliasi.
- Unit pendapatan yang sudah dapat dibedakan adalah poli kunjungan, pendaftaran, dan farmasi untuk kategori tarif yang tersedia. Kategori di luar daftar memiliki kode unit pendapatan kosong sampai pemetaan dibuat.
- Paket tidak mengambil data master pasien, diagnosis, SOAP, deskripsi tindakan, catatan pembayaran, atau hasil lab. Nama kolom tetap untuk memudahkan pemetaan ke spreadsheet/jurnal eksternal. String yang mudah ditafsirkan sebagai rumus spreadsheet diberi awalan apostrof.
- Pengunduhan tercatat sebagai `FIN / EXPORT_CSV`. Kode kategori tarif dan unit dapat dipetakan ke bagan akun pada aplikasi keuangan.
- Tutup shift, pencairan dan koreksi klaim, jasa medis, refund, penerimaan pemasok, dan faktur pembelian belum termasuk pada ekspor ini karena modul transaksi atau model datanya masih terpisah/belum tersedia.

Migrasi `20261209020000_finance_csv_events` membuat tabel, memuat baseline, dan memasang trigger sumber. Pemasangan mengambil kunci tulis sementara pada tabel billing/pembayaran/mutasi agar tidak ada transaksi yang terlewat pada batas migrasi. Uji PostgreSQL 16 lokal memverifikasi backfill atas tagihan, pembayaran dan stok sintetis serta memastikan deploy kedua tidak menggandakan baseline. Uji API memeriksa isi ZIP, ID transaksi yang stabil dan pemisahan data sintetis. Uji Chromium memeriksa unduhan ZIP dari dashboard. Format kolom aplikasi tujuan perlu digunakan untuk uji impor dengan data sintetis.
