# Draft Spesifikasi Teknis — Manajemen Master Data Admin

> **Status:** Draft untuk review bisnis, klinis, farmasi, keuangan, dan keamanan; belum disetujui untuk implementasi.
> **Basis inspeksi runtime:** `main` pada merge commit PR #5 `430901d` (4 Desember 2026).
> **Modul terkait:** `CORE`, `REG`, `CLN`, `PHA`, `BIL`, `INT-BPJS`, `INT-SS`.
> **Dokumen terkait:** [`01-core.md`](01-core.md), [`03-reg.md`](03-reg.md), [`05-pha.md`](05-pha.md), [`06-bil.md`](06-bil.md), [`07-int-bpjs.md`](07-int-bpjs.md), [`08-int-ss.md`](08-int-ss.md), [`database-schema.md`](../database-schema.md), [`database-migrations.md`](../database-migrations.md).

Dokumen ini adalah suplemen teknis terhadap spesifikasi `CORE`, bukan pernyataan bahwa fitur sudah tersedia. Implementasi aktual saat ini menggunakan `apps/api/prisma/schema.prisma` dan migrasi Prisma sebagai sumber kebenaran runtime. `docs/specs/01-core.md` dan `docs/database-schema.md` menggambarkan sebagian target, tetapi skema dan endpoint yang didokumentasikan di sana belum seluruhnya sama dengan aplikasi. **Rekonsiliasi tersebut wajib menjadi gerbang sebelum migrasi atau kode fitur dimulai.**

## 1. Tujuan dan hasil yang dituju

Menyediakan satu tempat administrasi yang aman untuk memasukkan serta memelihara data referensi klinik, sehingga modul pendaftaran, klinis, farmasi, billing, dan integrasi memakai sumber data yang konsisten. Pengguna tidak perlu memasukkan master yang sama melalui seed, SQL, dan UI secara berulang.

Hasil MVP yang dituju:

1. Admin yang berwenang dapat menyiapkan profil organisasi, unit/poli, data praktisi/staf, penjamin, katalog layanan/tarif, katalog obat/alkes, jadwal praktik, akun login, dan identifier integrasi non-rahasia melalui UI/API yang terotorisasi.
2. Satu entitas master memiliki satu identitas internal stabil, kode bisnis yang tervalidasi, status aktif/nonaktif, pencatatan audit, dan aturan perubahan yang aman ketika sudah dipakai transaksi.
3. Data transaksi menyimpan snapshot kode, nama, dan harga yang berlaku pada saat transaksi; perubahan master setelahnya tidak mengubah histori invoice, resep, encounter, atau laporan lama.
4. Pengaturan credential eksternal tetap berada di secret manager/environment, bukan di form Admin atau database konfigurasi yang dapat dibaca browser.

## 2. Kondisi runtime yang menjadi baseline

| Area | Yang sudah ada pada runtime `main` | Kesenjangan yang harus ditutup |
|---|---|---|
| Organisasi/unit | `CoreClinicUnit` berisi kode, nama, jenis, kode BPJS opsional, status; API `GET/POST /api/v1/core/units`. | Belum ada profil klinik menyeluruh, form admin UI, edit/nonaktif unit dari UI, atau identifier SATUSEHAT unit pada model ini. |
| User/role | `CoreUser`, `CoreRole`, endpoint login/me, guard berbasis role code, login throttle. User memuat beberapa atribut profesional. | Belum ada CRUD user/role via Admin UI/API. `@Roles(...)` masih mengotorisasi role code eksplisit; `permissions` JSON bukan matriks permission granular yang aman untuk diedit bebas. Dashboard masih menerima JWT manual. |
| Praktisi/SDM | `CoreUser` dapat ditautkan ke janji temu, registrasi, encounter, resep; punya SIP, IHS Practitioner ID, kode dokter BPJS. | Belum ada entitas praktisi terpisah dari akun login; petugas tanpa akun tidak dapat dikelola sebagai master; tidak ada UI CRUD SDM. |
| Jadwal praktik | `RegAppointment` menyimpan tanggal/waktu janji temu tertentu, dokter opsional, poli, dan penjamin. | Belum ada master jadwal praktik berulang, kapasitas/slot, atau pengecualian jadwal. Appointment bukan master roster dokter. |
| Penjamin | Nilai `payerType` masih berupa string pilihan tetap (`SELF_PAY`, `BPJS`, `INSURANCE`) pada UI/DTO. | Belum ada katalog penjamin, kontrak/tanggal berlaku, atau konfigurasi syarat administrasi per penjamin. |
| Tarif layanan | Harga dapat berada pada tindakan encounter; biaya pendaftaran dapat diteruskan saat pembuatan invoice. | Belum ada katalog layanan/tindakan dan tarif pusat, tarif per penjamin/unit, atau histori masa berlaku. Nilai pada request bukan pengganti master tarif. |
| Farmasi | `PhaMedicine` mempunyai harga jual saat ini (`unitPrice`), status, kode KFA, stok minimum; API create/update tersedia untuk role tertentu. UI PHA hanya menampilkan katalog dan menangani dispensing. | Belum ada form tambah/edit katalog atau harga di UI dan belum ada histori harga terjadwal. Katalog alkes/BMHP belum dibedakan eksplisit dari obat. |
| Rawat inap | Belum ada model kelas, bangsal, kamar, atau bed. | Perlu desain setelah scope layanan rawat inap disetujui; jangan menambah stub master yang tidak terhubung ke admission/bed management. |
| Integrasi | Ada field identifier BPJS pada unit/user, data SEP/bridge/outbox, `IntSsMapping`, endpoint daftar mapping/outbox. README menandai BPJS mock/outbox dan SATUSEHAT tanpa OAuth2/worker/live send. | Belum ada layar administrasi pemetaan fasilitas/unit/praktisi/obat yang lengkap; mapping resource hasil sinkronisasi bukan tempat credential; integrasi live belum masuk MVP. |

## 3. Batas lingkup

### 3.1 Termasuk dalam MVP administrasi rawat jalan

- Profil satu fasilitas klinik dan pengaturan zona waktu.
- Master unit layanan/poliklinik.
- Data staf dan praktisi, dengan relasi akun login opsional.
- Jadwal praktik dokter/praktisi dan pengecualian jadwal.
- Katalog penjamin awal dan pemetaan nilai transaksi lama.
- Katalog layanan/tindakan/penunjang dengan tarif berlaku dan relasi ke penjamin/unit bila disetujui.
- Katalog obat/alkes serta harga jual; stok dan batch tetap mengikuti alur `PHA` yang telah ada.
- Pengelolaan akun, status aktif, reset kredensial, role bawaan, dan audit; login UI yang aman sebagai dependensi penggunaan konsol Admin.
- Pengelolaan identifier integrasi non-rahasia pada profil organisasi/unit/praktisi/katalog yang relevan; monitoring dan retry outbox mengikuti modul adaptor.
- Provisioning awal melalui seed yang idempotent dan template import yang tervalidasi agar setup awal tidak berulang secara manual.

### 3.2 Ditunda atau di luar MVP

- Master kelas/kamar/bed rawat inap dan status okupansi. Ini masuk fase rawat inap tersendiri setelah admission, perpindahan pasien, housekeeping, dan aturan tempat tidur disetujui. Draft model konseptualnya ada pada Bagian 5.8.
- Pengiriman BPJS/SATUSEHAT ke endpoint live, penyimpanan atau pengeditan secret integrasi dari UI, dan pengelolaan credential provider.
- Payroll, absensi, klaim remunerasi, HRIS, dan kalender cuti penuh.
- Role/permission designer yang dapat membuat permission arbitrer. MVP memakai role bawaan dan permission map yang ditentukan kode sampai enforcement granular diterapkan end-to-end.
- Multi-tenant/multi-klinik operasional. Data model disiapkan agar dapat ditautkan ke satu organisasi sekarang, tanpa mengaktifkan tenant isolation yang belum diuji.

## 4. Peran pengguna dan batas kewenangan

`ADMIN` pada aplikasi tetap tidak boleh menjalankan tindakan klinis Final Sign. Hak pengelolaan master tidak otomatis memberi hak membaca isi rekam medis atau melakukan dispensing/pembayaran.

| Kemampuan | ADMIN | REGISTRATION | DOCTOR/NURSE | PHARMACY | CASHIER | MANAGEMENT |
|---|---:|---:|---:|---:|---:|---:|
| Ubah profil klinik, unit/poli | Kelola | Baca/pilih | Baca/pilih | Baca seperlunya | Baca seperlunya | Baca |
| Kelola profil praktisi/jadwal | Kelola | Baca untuk registrasi | Baca jadwal sendiri/unit | Tidak | Tidak | Baca terbatas |
| Buat/nonaktif akun dan assign role bawaan | Kelola terbatas | Tidak | Tidak | Tidak | Tidak | Tidak |
| Kelola penjamin dan tarif layanan | Kelola; perubahan tarif diaudit | Baca/pilih | Baca tarif relevan | Tidak | Baca pada transaksi | Baca agregat |
| Kelola master obat/alkes | Kebijakan awal: kelola katalog/harga atau menyetujui perubahan harga | Tidak | Baca katalog | Kelola katalog/stok sesuai izin | Baca harga untuk billing | Tidak |
| Kelola mapping identifier eksternal non-rahasia | Kelola | Tidak | Input data klinis yang diperlukan saja | KFA/katalog sesuai kewenangan | Tidak | Baca status |
| Final Sign rekam medis | **Tidak** | Tidak | DOCTOR pemilik encounter saja | Tidak | Tidak | Tidak |

**Catatan otorisasi:** matriks di atas adalah target bisnis. Sebelum implementasi, pemilik klinik perlu menyetujui apakah pengubahan harga obat hanya boleh dilakukan ADMIN, boleh dilakukan PHARMACY dengan approval, atau dipisah antara `pha.catalog.write` dan `pha.price.approve`. Semua keputusan harus diterapkan di backend guard/service, tidak hanya menyembunyikan tombol.

## 5. Rancangan domain dan data

Nama model berikut bersifat target. Nama tabel/kolom final harus direkonsiliasi terhadap Prisma aktual sebelum migrasi dibuat.

### 5.1 Profil organisasi klinik

Target `CoreOrganization` (satu record aktif pada deployment awal):

- `id`, `code`, `legalName`, `displayName`, `facilityType`, `address`, `phone`, `email`, `timezone` (default `Asia/Jakarta`), `bpjsFaskesCode`, `satusehatOrganizationId`, `isActive`, `createdAt`, `updatedAt`, `createdBy`, `updatedBy`.
- Simpan identifier eksternal sebagai string; jangan menurunkan/menebak kode dari nama.
- MVP mengunci satu organisasi aktif per instalasi. Jangan membuat UI pemilih organisasi sampai dukungan multi-organization benar-benar ada.
- Kode dan identifier eksternal yang semestinya unik diberi constraint unik setelah aturan cakupannya disepakati.

### 5.2 Unit layanan dan poliklinik

Pertahankan `CoreClinicUnit` sebagai tabel runtime saat ini untuk menghindari duplikasi tabel `core_clinic_units` dan `core_polyclinics`.

Tambahan yang dipertimbangkan: `organizationId`, deskripsi, jenis unit yang tervalidasi, `satusehatLocationId`, dan `isActive`. Pertahankan `bpjsCode` dengan nama domain yang jelas (`bpjsPolyclinicCode` jika terbukti digunakan sebagai kode poli). Berikan relasi unit ke praktisi, jadwal, registrasi, serta tarif.

Validasi: kode unik dalam organisasi; unit yang telah dirujuk transaksi tidak dapat hard-delete; penonaktifan mencegah pemakaian pada transaksi baru tetapi histori tetap dapat dibaca. Migrasi harus memeriksa data saat ini sebelum menetapkan semua unit kepada organisasi default.

### 5.3 Staf, praktisi, dan akun

Pisahkan identitas profesional dari kredensial login:

- `CorePractitioner`: `id`, `fullName`, `professionType` (`DOCTOR`, `NURSE`, `MIDWIFE`, `PHARMACIST`, `OTHER`), `specialtyName`, `strNumber`, `sipNumber`, `bpjsDoctorCode`, `satusehatPractitionerId`, `isActive`, timestamps dan audit actor.
- `userId` opsional dan unik menghubungkan praktisi ke `CoreUser`. Praktisi boleh tidak mempunyai akun. Akun login adalah identitas keamanan, bukan sumber tunggal data profesional.
- Gunakan `CorePractitionerAssignment` untuk relasi banyak-ke-banyak praktisi-unit dengan peran tugas, tanggal mulai/akhir, dan status; jangan simpan hanya satu poli jika staf dapat bertugas di beberapa unit.
- Jangan mewajibkan NIK staf kecuali tujuan, dasar pemrosesan, retensi, dan perlindungannya disetujui. Bila dibutuhkan, simpan terenkripsi/masked dan batasi akses.

**Kompatibilitas relasi runtime:** saat ini REG/CLN/PHA menautkan praktisi secara langsung ke `CoreUser`. Sebelum memindahkan FK ke `CorePractitioner`, buat rencana migrasi/backfill dan kompatibilitas dua arah. ID praktisi harus konsisten untuk registrasi, encounter, prescription, dan audit; perubahan ini tidak boleh mengubah ownership/sign yang sudah tersimpan.

### 5.4 Jadwal praktik dan pengecualian

Target `CorePracticeSchedule` berulang:

- `id`, `practitionerId`, `clinicUnitId`, `dayOfWeek`, `startTime`, `endTime`, `slotDurationMinutes`, `capacityPerSlot`, `validFrom`, `validTo` opsional, `timezone`, `isActive`, timestamps/audit.
- `CoreScheduleException`: tanggal tertentu, jenis `CLOSED`/`OVERRIDE`, waktu pengganti opsional, alasan, pencatat, dan status.
- Jadwal efektif memakai waktu lokal organisasi. Tanggal/jam API harus eksplisit dengan zona waktu dan tidak mengandalkan timezone mesin klien.
- Tolak rentang waktu invalid, overlap aktif pada praktisi/unit yang sama, durasi/kapasitas nol, dan perubahan tanggal efektif yang bertentangan. Aturan overlap lintas unit perlu keputusan kapasitas tenaga.
- Jadwal menjadi sumber validasi appointment hanya setelah integrasi REG diselesaikan. Booking perlu memeriksa slot dan kapasitas secara transaksional agar dua request bersamaan tidak melebihi kapasitas.
- Perubahan jadwal tidak boleh mengubah appointment yang sudah dibooking diam-diam. Tampilkan daftar affected appointments dan minta pembatalan/pemindahan eksplisit beserta alasan.

### 5.5 Penjamin

Target `CorePayer`: `id`, `code`, `name`, `payerType` (`SELF_PAY`, `BPJS`, `INSURANCE`, `OTHER`), status, tanggal efektif, konfigurasi referensi non-rahasia, dan timestamps/audit. Detail kontrak/nomor polis tidak disimpan pada master jika merupakan data transaksi.

Seed awal `SELF_PAY`, `BPJS`, dan `INSURANCE`, lalu migrasikan nilai string lama ke FK secara deterministik. Nilai transaksi historis harus mempertahankan `payerCodeSnapshot`/`payerNameSnapshot`; menonaktifkan penjamin tidak menghapus invoice lama. Persyaratan eligibilitas SEP dan credential tetap pada `INT-BPJS`, bukan pada `CorePayer`.

### 5.6 Layanan/tindakan/penunjang dan tarif

Pisahkan definisi layanan dari harga yang berlaku:

- `CoreServiceCatalog`: `id`, `code`, `name`, `category` (`REGISTRATION`, `CONSULTATION`, `PROCEDURE`, `LAB`, `IMAGING`, `OTHER`), unit, optional `icd9cmCode`, `isActive`, timestamps/audit.
- `CoreServiceTariffRate`: `id`, `serviceId`, `payerId` nullable untuk tarif umum/default, `clinicUnitId` nullable bila tarif berbeda per unit, `amount` `Decimal(15,2)`, `validFrom`, `validTo` nullable, status, alasan perubahan, timestamps/audit.
- Pemilihan tarif deterministik: tarif exact penjamin+unit → penjamin umum → tarif umum; aturan prioritas ini harus disetujui pemilik keuangan sebelum implementasi.
- Cegah dua harga aktif yang tumpang tindih pada kombinasi service/payer/unit yang sama. Perubahan harga membuat versi baru dengan tanggal berlaku, bukan menimpa harga lama.
- Saat invoice dibuat, simpan `serviceId` opsional, kode/nama/harga/penjamin snapshot dan sumber transaksi pada `BilInvoiceItem`. Invoice lama tidak dihitung ulang karena harga master berubah.
- Tindakan `CLN` dan komponen `BIL` harus mengambil tarif dari service yang sama. Hindari input `unitPrice` bebas dari browser; API menghitung/memvalidasi harga server-side.

Harga lab/penunjang mengikuti service catalog bila jenis layanan dan prosesnya telah disetujui. Integrasi LIS eksternal bukan prasyarat untuk master tarif lokal.

### 5.7 Katalog obat dan alat kesehatan

Pertahankan `PhaMedicine` sebagai katalog obat yang sekarang digunakan resep/stok. Untuk membedakan BMHP/alkes, tambahkan `itemCategory` (`MEDICINE`, `MEDICAL_SUPPLY`, `MEDICAL_DEVICE`) dengan migration default `MEDICINE`, setelah klasifikasi operasional disetujui.

- Identitas: kode internal unik, nama dagang/generik, bentuk, kekuatan, satuan, kode KFA opsional, kategori, status aktif, `isFornas`, stok minimum.
- Harga jual: simpan histori harga dengan `validFrom`/`validTo` atau mekanisme versi setara. `unitPrice` saat ini dapat dipertahankan sebagai harga aktif terproyeksi selama transisi.
- Harga beli tetap berada di batch/penerimaan stok (`PhaStockBatch.purchasePrice`) dan tidak dicampur dengan harga jual.
- `PhaPrescriptionItem.unitPrice` dan baris invoice mempertahankan snapshot harga ketika resep/invoice dibuat. Pembaruan harga master hanya memengaruhi transaksi baru.
- Pisahkan pembuatan/edit item katalog dari penerimaan batch. Menyunting nama/harga tidak boleh menambah atau mengubah stok; stok awal/penerimaan wajib masuk melalui workflow stock-in yang tercatat.
- Perubahan kode/identitas produk yang telah dipakai resep tidak boleh menghapus histori; nonaktifkan item bila tidak boleh diresepkan kembali.

### 5.8 Kelas, bangsal, kamar, dan bed rawat inap — fase lanjutan

Tidak termasuk migrasi MVP rawat jalan. Setelah pemilik klinik menetapkan kapasitas dan kebijakan operasional, rancangan awal dapat memakai `InpatientWard`, `RoomClass`, `InpatientRoom`, `InpatientBed`, serta transaksi `Admission/BedAssignment` pada domain inpatient. Status okupansi harus berasal dari assignment/admission aktif, bukan field admin yang dapat disetel menjadi `AVAILABLE` secara manual. Tentukan sebelum implementasi: kelas BPJS vs kelas fasilitas, multi-bed per kamar, isolasi, maintenance/cleaning, tanggal efektif, perpindahan, dan audit perpindahan bed.

### 5.9 Pengingat jadwal kunjungan pasien melalui WhatsApp

Ini adalah integrasi outbound yang dipicu oleh appointment REG, bukan broadcast pemasaran dan bukan pengganti pencatatan appointment. Aturan reminder harus membaca waktu kunjungan yang tersimpan pada appointment dan timezone organisasi (`Asia/Jakarta` secara default); jangan menjadwalkan pesan langsung dari pola jadwal praktik karena pola itu bukan booking pasien.

Model konseptual, yang harus direkonsiliasi terhadap model pasien/appointment runtime sebelum migrasi:

- Preferensi kontak pasien menyimpan nomor WhatsApp tervalidasi dalam format E.164 atau merujuk nomor kontak utama yang ada, status persetujuan eksplisit, sumber/waktu persetujuan, waktu opt-out, dan aktor pencatat. Hindari menyimpan salinan nomor yang tidak perlu.
- Kebijakan reminder organisasi menyimpan status aktif, lead time yang disetujui (misalnya 24 jam dan 2 jam sebagai contoh, bukan default yang ditetapkan), batas waktu pengiriman, locale/template WhatsApp yang telah disetujui, serta versi konfigurasi.
- Outbox reminder menyimpan appointment, revisi appointment, waktu kirim terjadwal, offset, kunci idempotensi, status, jumlah percobaan, kode error tersanitasi, ID pesan provider, serta timestamp `accepted/delivered/failed` bila disediakan. Jangan menyimpan isi percakapan atau payload pasien lengkap.

Alur wajib: appointment dibuat/dikonfirmasi → dalam transaksi yang sama buat reminder outbox sesuai kebijakan → worker mengambil pesan yang jatuh tempo → periksa ulang status appointment, consent/opt-out, nomor, dan waktu kunjungan → kirim melalui adapter resmi WhatsApp Business Platform/BSP → simpan status dan proses callback delivery yang signature-nya diverifikasi. Pesan harus idempotent berdasarkan appointment + revisi + offset; callback duplikat tidak boleh menggandakan status. Appointment yang dijadwal ulang atau dibatalkan membatalkan reminder tertunda yang lama dan, bila masih memenuhi syarat, membuat jadwal baru. Perubahan jadwal praktik saja tidak boleh menggeser atau mengirim pesan ke appointment yang sudah ada.

Kirim hanya jika pasien telah menyetujui kanal WhatsApp dan belum opt-out. Template harus memuat informasi minimum yang diperlukan—nama klinik, tanggal/jam, lokasi/poli, serta cara menghubungi klinik—tanpa diagnosis, alasan kunjungan, hasil klinis, atau detail sensitif. Jangan mengirim ke appointment lama hasil backfill kecuali ada persetujuan dan keputusan eksplisit. Kegagalan provider ditangani dengan retry terbatas/backoff, idempotensi, dan antrean gagal untuk ditinjau; status accepted oleh provider tidak boleh disebut delivered. Reminder tidak otomatis membatalkan/memindahkan appointment dan balasan bebas tidak mengubah booking. Credential provider dikelola di secret manager, webhook diverifikasi, dan penggunaan akun WhatsApp personal/otomasi tidak resmi tidak termasuk desain.

MVP yang diusulkan adalah pengingat appointment terjadwal outbound, persetujuan/opt-out yang dapat diaudit, status pengiriman untuk petugas, serta konfigurasi lead time dan template yang telah disetujui. Konfirmasi, pembatalan via tautan/chat, chatbot, pesan pemasaran, fallback ke SMS, dan integrasi live belum termasuk sampai ada desain dan persetujuan terpisah.

## 6. Kontrak API target

Semua route berada di bawah `/api/v1`; route di tabel ini **usulan draft**, bukan endpoint yang dinyatakan sudah ada. Pakai pagination/filter (`q`, `isActive`, `clinicUnitId`, `effectiveAt`) untuk daftar besar dan validasi DTO dengan `whitelist`, `forbidNonWhitelisted`, dan transformasi tipe.

| Method | Route target | Fungsi |
|---|---|---|
| `GET/PATCH` | `/core/organization` | Baca/perbarui profil organisasi; satu organisasi aktif pada MVP. |
| `GET/POST/PATCH` | `/core/units`, `/core/units/:id` | Daftar/buat/ubah/nonaktif unit dan poli; pertahankan route yang sudah ada. |
| `GET/POST/PATCH` | `/core/practitioners`, `/core/practitioners/:id` | Kelola direktori praktisi/staf; akun login opsional. |
| `GET/POST/PATCH` | `/core/practitioners/:id/assignments` | Kelola penugasan unit dan rentang berlaku. |
| `GET/POST/PATCH` | `/core/practice-schedules`, `/core/practice-schedules/:id` | CRUD pola jadwal; exception dikelola lewat nested route terpisah. |
| `GET/POST/PATCH` | `/core/payers`, `/core/payers/:id` | Kelola katalog penjamin dan masa aktif. |
| `GET/POST/PATCH` | `/core/services`, `/core/services/:id` | Kelola katalog layanan, bukan tindakan encounter. |
| `GET/POST/PATCH` | `/core/service-tariffs`, `/core/service-tariffs/:id` | Baca/tambah versi tarif; jangan menimpa invoice lama. |
| `GET/POST/PATCH` | `/pha/medicines`, `/pha/medicines/:id` | Kelola katalog obat/alkes; pertahankan alias route saat ini atau sediakan versioned compatibility. |
| `GET` | `/pha/medicines/:id/prices` | Histori harga obat; tambah/ubah versi harga lewat route terbatas, bukan edit histori lama. |
| `GET/POST/PATCH` | `/core/users`, `/core/users/:id` | Daftar/buat/ubah status dan role bawaan; tidak pernah mengembalikan hash/password. |
| `POST` | `/core/users/:id/password-reset` | Memulai reset melalui mekanisme sekali pakai yang disetujui; tidak mengembalikan password existing. |
| `GET` | `/core/roles` | Daftar role bawaan dan ringkasan hak baca-saja pada MVP. Tidak ada edit permission arbitrer. |
| `GET` | `/core/audit-logs` | Viewer audit terfilter dan berpaginasi; pertahankan endpoint yang ada. |
| `GET` | `/int-ss/mappings`, `/int-ss/outbox`, `/int-bpjs/outbox` | Monitoring mapping/transaksi adaptor yang sudah ada; bukan tempat mengisi secret. |
| `GET/PATCH` | `/core/notification-policies/appointment-reminders` | Baca/ubah status, lead time, jam kirim, locale dan template; perubahan dibatasi role dan diaudit. |
| `GET/PATCH` | `/reg/patients/:id/contact-preferences` | Baca/perbarui nomor dan consent WhatsApp oleh role yang berwenang; catat sumber persetujuan/opt-out. |
| `GET` | `/admin/notifications/whatsapp/outbox` | Monitor status antrean/reminder dengan data pasien minimal; tidak menampilkan credential atau payload provider mentah. |
| `POST` | `/int-whatsapp/webhooks/:provider` | Callback status provider; wajib validasi signature, timestamp, dan deduplikasi event. |

Endpoint `PATCH /core/units/:id` dan resource baru harus mendapat guard eksplisit; menambah UI tanpa guard server tidak memenuhi spesifikasi.

## 7. UI target

Route usulan di Next.js App Router:

- `/login`: form username/password dengan indikator jelas `STAGING`/`PRODUCTION`; jangan lagi meminta user menempelkan JWT. Sesi dan storage token harus ditetapkan melalui review keamanan; token tidak boleh disimpan di `localStorage`.
- `/admin`: ringkasan kesiapan setup (profil belum lengkap, master kosong, mapping belum diisi, jadwal belum tersedia) dengan tautan ke tugas yang berwenang.
- `/admin/organization`, `/admin/units`, `/admin/practitioners`, `/admin/schedules`, `/admin/payers`, `/admin/services`, `/admin/tariffs`, `/admin/users`, `/admin/integrations`.
- `/admin/notifications/whatsapp`: status integrasi, kebijakan lead time/template, dan antrean terkirim/gagal; tidak ada input credential provider di UI. Pada detail registrasi/appointment, petugas berwenang dapat melihat status consent dan status reminder tanpa isi sensitif.
- `/admin/pharmacy/catalog` atau subpanel katalog pada modul Farmasi untuk item, kategori, KFA, harga, status, dan histori; proses stock-in tetap di PHA inventory.
- `/admin/audit-logs` hanya baca, filter tanggal/aktor/modul/aksi/resource, detail before/after yang sudah disanitasi.
- Navigasi dan form ditampilkan berdasarkan role/permission, tetapi API selalu otoritatif. Pesan 401/403/409/validation harus jelas tanpa membocorkan payload sensitif.
- Setiap perubahan master kritis menampilkan konfirmasi dengan ringkasan perubahan dan meminta alasan untuk perubahan tarif, identifier eksternal, penonaktifan, serta perubahan berdampak ke jadwal/transaksi.

### 7.1 Alur setup awal dan import

1. Admin membuka checklist setup dan melengkapi profil organisasi/unit layanan.
2. Admin memasukkan atau mengimpor data praktisi; sistem mendeteksi duplikat dengan kode/identifier yang disetujui dan memungkinkan link akun login opsional.
3. Admin menetapkan role akun dari pilihan bawaan; hak ADMIN tidak otomatis diberikan kepada seluruh staf.
4. Admin menyiapkan penjamin, katalog layanan/tarif, katalog obat/alkes dan harga, lalu jadwal praktik.
5. Admin mengisi identifier non-rahasia BPJS/SATUSEHAT setelah diverifikasi; status sandbox/live dikelola di luar master.
6. Import CSV mengikuti pola `preview → validasi → konfirmasi → commit`, memberi laporan error per baris, dan idempotent berdasarkan business code yang stabil. Tidak boleh menyimpan password dalam file impor.

## 8. Aturan audit, perubahan, dan keamanan

- Terapkan least privilege pada API/service dan UI. Daftar permission yang diusulkan: `core.organization.read/write`, `core.unit.read/write`, `core.practitioner.read/write`, `core.schedule.read/write`, `core.payer.read/write`, `core.service.read/write`, `core.tariff.read/write`, `core.user.read/create/update/reset_password`, `pha.catalog.read/write`, `pha.price.read/write`, `int.mapping.read/write`.
- Untuk menjaga kompatibilitas, implementasi dapat sementara memetakan permission target ke role code eksplisit saat ini (`ADMIN`, `REGISTRATION`, `NURSE`, `DOCTOR`, `PHARMACY`, `CASHIER`, `MANAGEMENT`). Jangan mengaktifkan permission custom sampai guard, token, migration, test, dan seluruh controller menggunakan mekanisme yang sama.
- `ADMIN` tidak boleh Final Sign encounter. Perubahan akun, role, profil tenaga medis, unit, jadwal, payer, tarif, harga obat, import, mapping, dan status aktif harus menulis `CoreAuditLog` berisi aktor, aksi, entity, waktu, IP/User-Agent seperlunya, reason, dan before/after yang sudah disanitasi.
- Audit append-only. Jangan simpan password, access/refresh token, secret provider, data kartu penuh, atau payload sensitif mentah pada metadata audit.
- Gunakan soft deactivation untuk data master yang telah dirujuk. Hard-delete hanya untuk record draft yang tidak berelasi melalui prosedur khusus/test; master produksi memiliki histori.
- Harga dan identifier eksternal yang berubah harus memiliki histori atau before/after audit. Invoice dan resep mempertahankan snapshot harga yang berlaku saat transaksi.
- Login user: rate limit yang ada dipertahankan. Reset kata sandi memakai token sekali pakai yang hashed, kedaluwarsa, sekali pakai, tidak dicatat plaintext, dan mewajibkan perubahan kata sandi bila akun memakai kredensial sementara.
- Identifier profesional (SIP/STR/IHS/BPJS) hanya ditampilkan pada role yang memerlukan; secret integrasi hanya dikelola oleh secret store dan tidak pernah dikirim ke frontend.
- Hentikan penggunaan token JWT paste/localStorage sebagai alur UI untuk pengguna operasional. Sesi browser aman (cookie `HttpOnly`, `Secure`, `SameSite`/atau alternatif yang disetujui) harus dirancang dan diuji sebelum admin UI staging digunakan.
- Consent/opt-out, perubahan nomor, kebijakan reminder, retry manual, dan status callback WhatsApp harus memiliki aktor/waktu audit; nomor telepon dan metadata kontak dibatasi aksesnya. Jangan menaruh nomor penuh, isi template aktual, token atau payload webhook di log aplikasi/audit.

## 9. Migrasi dan strategi kompatibilitas

1. **Rekonsiliasi skema dahulu:** bandingkan Prisma aktual+migrasi dengan `docs/database-schema.md` dan `docs/specs/01-core.md`. Putuskan nama akhir/relasi tanpa mengasumsikan tabel dokumentasi sudah ada. Jangan membuat kedua tabel `CoreClinicUnit` dan `CorePolyclinic` yang menduplikasi data.
2. **Pertahankan history:** jangan mengedit migrasi yang sudah diterapkan. Tambahkan migrasi baru berurutan. Jangan gunakan `db push` atau `migrate reset` pada database existing.
3. **Profil/unit:** buat organisasi default melalui migrasi/seed yang idempotent; tautkan unit existing dengan organisasi hanya setelah seluruh record dan batas nullability diperiksa.
4. **Praktisi:** buat tabel praktisi dan assignment; buat backfill deterministik dari `CoreUser` yang terkait dokter/tenaga klinis. Pastikan FK appointment/registration/encounter/prescription lama tetap dapat dibaca. Rilis kompatibilitas bertahap (expand → backfill → switch reads/writes → contract setelah verifikasi), bukan rename/destructive migration langsung.
5. **Penjamin:** seed katalog kode tetap dan backfill nilai string yang dikenali. Nilai tak dikenal masuk laporan rekonsiliasi, tidak dipetakan diam-diam ke `SELF_PAY`.
6. **Tarif:** jangan mengarang tarif bisnis saat migration. Master boleh kosong atau berisi seed demo yang ditandai dummy; pemilik klinik mengimpor tarif resmi dengan tanggal berlaku sebelum billing mengharuskan master.
7. **Harga PHA:** migrasi harga aktif dari `PhaMedicine.unitPrice` ke versi harga jika disetujui; semua `PhaPrescriptionItem.unitPrice` yang sudah tersimpan dipertahankan. Jangan mengubah nilai pembelian batch menjadi harga jual.
8. **Uji database kosong dan upgrade:** PostgreSQL disposable `_test`, `migrate deploy`, schema diff terhadap Prisma, data dummy lama tetap ada, foreign key/index/unik, audit, dan rollback/recovery plan pada staging representatif. Baseline existing hanya boleh ditandai sesuai prosedur `docs/database-migrations.md` setelah drift diverifikasi.
9. **Reminder WhatsApp:** tambahkan migrasi outbox/policy/preferensi hanya setelah model appointment dan pasien runtime dipastikan. Jangan membuat pengiriman massal/backfill otomatis; pesan tertunda harus bisa dibatalkan dan status histori tetap dipertahankan.

## 10. Rencana paket implementasi

### Paket 0 — Keputusan dan rekonsiliasi

- Review draft dengan owner klinik, penanggung jawab klinis, farmasi, keuangan, dan keamanan.
- Putuskan tarif penjamin/unit, governance perubahan harga, role codes, kebutuhan multi-unit, strategi login/reset, format import, serta kapan rawat inap masuk lingkup.
- Rekonsiliasi dokumentasi target terhadap Prisma/migrations. Hasilnya berupa ADR/data model final sebelum coding.

### Paket 1 — CORE: organisasi, unit, practitioner dan users

- Migrasi dan API profil organisasi, unit CRUD, practitioner terpisah, assignments, user account lifecycle, seed role bawaan, audit, dan bootstrap Admin.
- UI login aman serta layar Admin untuk organization, units, practitioners/users, audit.
- Tidak boleh membuka edit final Sign/akses data klinis kepada Admin.

### Paket 2 — Penjamin, layanan, tarif, dan katalog PHA

- Model/API/UI penjamin, service catalog, effective-dated rates, harga obat, historisasi harga dan snapshot transaksi.
- Adapter REG/CLN/BIL agar membaca master dan menghentikan input tarif bebas secara bertahap dengan compatibility mode yang terukur.
- PHA katalog UI terpisah dari stock movement; uji FEFO dan transaksi harga historis.

### Paket 3 — Jadwal praktik dan integrasi operasional REG

- Jadwal berulang/exception, tampilan kalender, capacity checks, appointment validation/transitions, conflict handling, dan audit.
- Jadwal dokter BPJS hanya dipetakan/dikirim melalui adapter ketika sandbox connector dan worker siap; jangan menandai sukses live dari mock.

### Paket 3B — Pengingat appointment WhatsApp

- Pisahkan PR integrasi dari CRUD master bila provider, consent, atau webhook belum disetujui; buat adapter resmi dan worker/outbox idempotent yang bereaksi pada appointment dibuat/dikonfirmasi, dijadwal ulang, dan dibatalkan.
- Implementasikan consent/opt-out, template yang disetujui, validasi callback, retry terbatas, audit, monitor status, serta pembatalan reminder kedaluwarsa. Uji dahulu dengan sandbox/synthetic phone numbers.
- Jangan aktifkan live sebelum pemilik klinik menyetujui provider/BSP, template, lead time, jam tenang, alur consent, biaya, kebijakan retensi, dan prosedur menangani gagal kirim.

### Paket 4 — Identifier integrasi/configuration

- UI menampilkan/mengelola identifier non-rahasia organisasi/unit/praktisi/obat; validasi dan audit.
- Pengaturan credential hanya melalui secret manager; contract test sandbox dan approval gate sebelum aktivasi live.

### Paket 5 — Rawat inap (keputusan/implementasi terpisah)

- Setelah Admission/ADT/bed workflow disetujui, implementasikan kelas/bangsal/kamar/bed, status okupansi berbasis transaksi, maintenance, dan audit perpindahan. Jangan memperluas Paket 1–4 dengan table stub.

Setiap paket memiliki PR terpisah sesuai batas domain, migration dan test tersendiri. Jangan menggabungkan perubahan keamanan besar dengan feature UI tanpa review dan gerbang tersendiri.

## 11. Strategi pengujian dan kriteria penerimaan

### 11.1 Backend dan migrasi

- Unit test DTO/business rules: keunikan code, field wajib, status aktif, rentang masa berlaku, tarif overlap, jadwal overlap, capacity, role assignment, dan sanitasi audit.
- Integration test PostgreSQL: CRUD setiap master, forbidden role 403, duplicate 409, audit log, soft deactivation dengan data relasi, tarif effective-date, invoice price snapshot, backfill practitioner, concurrency booking capacity, CSV dry-run/import idempotence.
- Integration test reminder: hanya appointment yang memenuhi consent/status terkirim; proses bersamaan dan retry tidak menggandakan pesan; reschedule/cancel membatalkan outbox lama; opt-out sebelum waktu kirim mencegah pengiriman; webhook signature salah/duplikat ditolak atau dideduplikasi.
- Fresh install: migrasi seluruhnya berhasil dan role/katalog awal di-seed tanpa akun produksi/password default.
- Upgrade: migrasi record dari schema runtime sebelumnya, seluruh registrasi/encounter/resep existing tetap tersambung ke praktisi yang benar dan data harga/transaksi lama utuh.
- Test hanya dengan database lokal disposable bernama `_test`, host loopback, fixture sintetis dengan ID unik, cleanup finally.

### 11.2 Frontend/E2E

- Playwright: login Admin → setup profil/unit → create practitioner → link user/role → create payer/service/tariff → set medicine price → configure schedule → verify options appear in REG/CLN/PHA/BIL → inspect audit.
- E2E reminder: buat appointment dengan kontak sintetis yang consent → outbox terjadwal sesuai timezone/lead time → simulasi status provider sandbox → cek tampilan status; ulangi untuk opt-out, reschedule, cancel, dan kegagalan provider. Jangan kirim ke nomor pasien nyata saat test.
- Negative cases: user non-admin tidak dapat membuka/mengubah master; ADMIN tidak dapat Final Sign; PHARMACY tidak dapat mengubah profil/role; perubahan tarif/harga tidak mengubah invoice lama; unit/praktisi nonaktif tidak dapat dipakai transaksi baru.
- Uji keyboard, validation messages, mobile/tablet layout, confirmation dialog, empty/loading/error state, session expiry, dan refresh persistence.

### 11.3 Kriteria selesai paket MVP

- Semua master rawat jalan yang termasuk scope dapat dikelola melalui UI dan API; tidak perlu SQL/manual API untuk setup biasa.
- Form memakai satu master ID untuk alur hilir; tidak ada daftar duplikat yang dipelihara terpisah per modul.
- Hak akses server-side diuji, audit before/after tersedia tanpa secret, dan data terkait tidak hard-delete.
- Nomor/kode, tarif, role, dan status yang dipilih di UI konsisten setelah refresh dan lintas modul.
- Migration fresh dan upgrade lulus; build API/web dan test integrasi serta E2E yang disepakati lulus.
- Fitur rawat inap/live integration tetap berstatus out-of-scope sampai paket terpisah disetujui.

## 12. Keputusan terbuka sebelum coding

1. Apakah instalasi akan selalu satu klinik/fasilitas atau ada kebutuhan multi-fasilitas/tenant?
2. Apakah satu praktisi dapat ditugaskan ke lebih dari satu unit/poli dan apakah role profesi dapat berubah menurut unit?
3. Apakah jadwal harus mendukung praktik bergilir, slot reservasi, kapasitas, hari libur, cuti dokter, walk-in, dan antrean BPJS sejak MVP?
4. Apakah tarif berbeda menurut poli, dokter, penjamin, kelas, jam, atau kontrak; siapa pemilik persetujuan dan tanggal efektif?
5. Siapa yang berwenang membuat katalog obat/alkes dan mengubah harga jual—ADMIN, PHARMACY, atau maker-checker dua orang?
6. Apakah diperlukan import CSV/Excel satu kali, dan siapa yang menyediakan data bersih/kode resmi?
7. Apakah akun user ditautkan satu-ke-satu ke praktisi, atau staf nonklinis juga perlu profil SDM; bagaimana proses onboarding/reset tanpa email provider?
8. Role mana saja yang boleh melihat identifier profesional? Apakah NIK praktisi benar-benar dibutuhkan?
9. Kapan rawat inap mulai masuk scope; apakah hanya master kelas/kamar atau termasuk admission, bed status, transfer, dan billing?
10. Provider/BSP WhatsApp resmi mana yang dipilih, siapa pemilik akun/template, dan kapan integrasi sandbox/live boleh diaktifkan?
11. Berapa lead time dan jam tenang reminder, apakah appointment same-day mendapat aturan berbeda, serta bagaimana menangani perubahan timezone/jadwal?
12. Bagaimana consent WhatsApp diberikan, dicatat, dicabut, dan diverifikasi; apakah nomor kontak utama dapat dipakai atau harus ada nomor terverifikasi terpisah?
13. Siapa yang meninjau pesan gagal, berapa batas retry/retensi status, dan apakah balasan pasien atau tautan konfirmasi/pembatalan akan menjadi fitur fase terpisah?
14. Identifier apa yang dikelola di aplikasi versus secret manager; siapa yang menjadi pemilik kode BPJS/SATUSEHAT dan persetujuan aktivasi sandbox/live?

**Keputusan sementara draft:** mulai dari satu fasilitas, rawat jalan, role bawaan yang sudah dipakai (`ADMIN`, `REGISTRATION`, `NURSE`, `DOCTOR`, `PHARMACY`, `CASHIER`, `MANAGEMENT`), dengan rawat inap dan integrasi live dipisah sebagai fase lanjutan. Keputusan ini harus dikonfirmasi sebelum Paket 0 dinyatakan selesai.
