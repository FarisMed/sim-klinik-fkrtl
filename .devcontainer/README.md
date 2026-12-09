# Staging privat SIM Klinik

Buat Codespace dari branch yang memuat konfigurasi ini. Biarkan port `3000` berstatus **Private**. Akun GitHub yang membuat Codespace dapat membuka alamat HTTPS pada tab **Ports → SIM Klinik Staging**. Port API dan PostgreSQL hanya dipakai antarlayanan. Gunakan data sintetis di lingkungan ini.

Konfigurasi memasang dependensi, membangun web dengan URL API satu origin, menjalankan migrasi, menyiapkan akun ADMIN staging, dan menyalakan aplikasi. Inisialisasi basis data berlangsung sekali per akun staging. Data uji disimpan di volume PostgreSQL Codespace. Simulasi BPJS tersedia dan integrasi eksternal dinonaktifkan.

Setelah Codespace menyala, jalankan perintah ini di terminal privat untuk melihat alamat dan kredensial yang dibuat khusus untuk instance itu.

```bash
bash .devcontainer/staging.sh access
```

Jika port menampilkan pesan layanan sedang mulai, periksa log startup di `.git/sim-klinik-staging/server.log`. Gunakan `bash .devcontainer/staging.sh start` untuk menyalakan ulang setelah sesi terhenti. Hentikan Codespace setelah pengujian untuk membatasi waktu compute. Staging ini mengikuti masa aktif Codespace.
