# Master Pengaturan Admin

Menu **Master Pengaturan** di dashboard memerlukan akun ADMIN. API menguji peran secara terpisah dari sidebar. Pengaturan master menyimpan perubahan yang diaudit. Penonaktifan mempertahankan kode dan riwayat yang telah tersimpan.

| Kelompok | Pengaturan |
|---|---|
| Organisasi, SDM dan hak akses | Profil faskes, data pegawai, akun non-admin, penugasan unit, jadwal mingguan dan audit perubahan. |
| Unit layanan dan fasilitas | Data unit, kode poli BPJS, Location ID SATUSEHAT, kamar, kelas, tempat tidur, loket dan monitor. |
| Klinis dan RME | Referensi ICD-10 dan ICD-9-CM, pemeriksaan lab/radiologi, nilai rujukan, pemetaan LOINC dan template. Kode dan pemetaan perlu divalidasi sebelum digunakan. |
| Farmasi, alkes dan inventori | Obat dan barang pada katalog yang digunakan farmasi, satuan, isi kemasan, stok minimum, KFA, DPHO, Fornas, serta referensi signa, rute dan pemasok. |
| Tarif, penjamin dan keuangan | Katalog layanan/penjamin/cara bayar, kelas, komponen tarif, masa berlaku dan paket layanan. |
| Sistem dan bridging | Status parameter BPJS dan SATUSEHAT, serta daftar perangkat cetak per unit dan workstation. |

## Pengaturan yang dipakai dalam alur saat ini

- Poli dan unit memakai data CORE yang sudah direferensikan oleh Pendaftaran. Perubahan kategori unit memerlukan unit baru. Unit dengan kunjungan aktif atau booking belum dapat dinonaktifkan.
- Penugasan unit memakai izin CORE yang sudah ada. `OUTPATIENT_ABAC_MODE` tetap dikendalikan pada server. Perubahan peran, username, kata sandi atau penonaktifan akun mencabut sesi aktif yang relevan.
- Pilih tanggal pada jadwal mingguan, lalu gunakan **Buat sesi dari jadwal**. Pendaftaran membaca sesi tersebut dari sumber yang sama dengan sesi yang dibuat manual. Pemeriksaan hari, periode jadwal, bentrok sesi dan batas kuota diterapkan oleh API.
- Master obat menggunakan katalog PHA yang sama dengan farmasi. Jenis barang, golongan, isi kemasan dan DPHO merupakan atribut katalog. Pergerakan stok tetap memakai transaksi batch yang ada.
- Nama, alamat, dan logo PNG/JPEG lokal dari Profil Faskes tampil sebagai kop pada dokumen non-label yang sudah memakai pencetakan bersama, misalnya struk dan kwitansi. Barcode label kecil menggunakan tata letak label yang sudah ada. Dokumen provider yang kelak diperoleh dari BPJS mengikuti format provider.

## Kesiapan integrasi

Referensi klinis, template, signa, rute, pemasok, kelas/tempat tidur, paket, dan tarif sudah dapat dicatat admin. Penggunaan otomatis di SOAP, LIS/RIS, Aplicares, algoritme tagihan, atau antarmuka klaim masih mengikuti pengembangan modul terkait. Publishing sesi dokter membuka kuota di SIM. Pengiriman jadwal otomatis ke Mobile JKN memerlukan jalur bridging tersendiri.

Kredensial dan pemilihan lingkungan eksternal tetap mengikuti konfigurasi server yang dijelaskan pada spesifikasi integrasi. Panel admin menjalankan pemeriksaan kelengkapan parameter. Pemetaan printer merupakan referensi perangkat per workstation dan jenis dokumen. Dialog cetak browser menangani pemilihan printer fisik.
