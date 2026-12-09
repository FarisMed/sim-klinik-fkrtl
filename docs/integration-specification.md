# Spesifikasi Integrasi (Konseptual) — SIM Klinik Utama FKRTL

| Atribut | Nilai |
|---|---|
| Dokumen | docs/integration-specification.md |
| Versi | 0.1 (Draft konseptual untuk review arsitektur) |
| Tanggal | 2026-11-30 |
| Status | **PROPOSED — menunggu persetujuan** |
| Terkait | docs/architecture.md, docs/database-design.md |

> **Penting:** Dokumen ini adalah desain **konseptual**. Nama endpoint, format header, struktur payload, dan aturan bisnis **wajib diverifikasi** terhadap dokumentasi teknis resmi terbaru (katalog/trustmark BPJS Kesehatan, dokumentasi SATUSEHAT Platform Kemenkes, petunjuk teknis E-Klaim INA-CBG) dan kredensial resmi klinik sebelum implementasi.
> Pengujian hanya di lingkungan **development/sandbox** penyedia dengan data dummy. Tidak ada pengiriman ke lingkungan production penyedia tanpa persetujuan.

---

## 1. Prinsip Integrasi

1. **Adapter terisolasi.** Setiap sistem eksternal punya adapter sendiri (`integration/bpjs_vclaim`, `bpjs_antrean`, `bpjs_icare`, `satusehat`, `eklaim`). Modul bisnis tidak memanggil API eksternal langsung.
2. **Sinkron hanya bila wajib.** Pemanggilan yang hasilnya dibutuhkan saat itu juga (cek kepesertaan, buat SEP, iCare) bersifat sinkron dengan timeout. Pengiriman data pelaporan (SATUSEHAT, task ID antrean) bersifat **asinkron** via **outbox**.
3. **Outbox pattern.** Transaksi lokal menulis entri `integration_outbox` dalam transaksi yang sama; worker mengirim, retry dengan exponential backoff, menandai `sent/failed`, dan menyediakan layar "antrean gagal" untuk petugas.
4. **Idempotensi.** Setiap kiriman punya kunci unik (mis. `encounter_id + resource_type`) agar tidak terkirim ganda.
5. **Logging terstruktur.** `integration_logs`: sistem, endpoint, request id, durasi, status code, kode respons penyedia, payload **disamarkan** (NIK/No. kartu di-mask), user pemicu.
6. **Kredensial per lingkungan** di secret store (development/sandbox vs production), tidak di-commit, dirotasi bila berganti personel.
7. **Fallback operasional.** Gangguan pihak luar tidak menghentikan pelayanan; ada prosedur manual dan input susulan.
8. **Pemetaan master** (poli, dokter, obat, organisasi) dikelola di tabel mapping, bukan hard-coded.

```
[Modul bisnis] → service → [Integration Adapter] → HTTP → [BPJS / SATUSEHAT / E-Klaim]
       │                         ▲
       └─> integration_outbox ───┘ (worker, retry, backoff)
                     │
               integration_logs
```

---

## 2. BPJS — Mekanisme Umum Web Service

Berlaku untuk VClaim, Antrean FKRTL, dan iCare (konsep umum; verifikasi detail per layanan):

| Aspek | Konsep |
|---|---|
| Kredensial | `cons-id`, `secret-key`, `user_key` per layanan dari BPJS Kesehatan untuk faskes |
| Header | `X-cons-id`, `X-timestamp` (epoch detik UTC), `X-signature`, `user_key` |
| Signature | HMAC-SHA256 dari `cons-id & timestamp` dengan `secret-key`, di-encode Base64 |
| Respons | Bagian `response` terenkripsi (AES-256-CBC, kunci diturunkan dari `cons-id + secret-key + timestamp`) lalu dikompresi (LZ-String) — dekripsi di adapter |
| Struktur | `metaData { code, message }` + `response` |
| Waktu | Sinkronisasi jam server (NTP) penting karena signature berbasis timestamp |
| Lingkungan | Development/sandbox dan production dengan base URL berbeda |

---

## 3. BPJS VClaim

**Tujuan:** layanan peserta JKN di FKRTL — kepesertaan, rujukan, SEP, dan data pendukung klaim.

### 3.1 Use case

| No | Use case | Pemicu di SIM | Mode |
|---|---|---|---|
| VC-01 | Cek kepesertaan (nomor kartu / NIK) | Pendaftaran pasien BPJS | Sinkron |
| VC-02 | Cari/validasi rujukan dari FKTP / antar-RS | Pendaftaran kunjungan BPJS | Sinkron |
| VC-03 | Referensi (diagnosa, poli, faskes, DPJP, dll) | Master data / form | Sinkron + cache |
| VC-04 | Insert SEP | Konfirmasi pendaftaran BPJS | Sinkron |
| VC-05 | Update / hapus SEP | Koreksi oleh petugas berwenang | Sinkron |
| VC-06 | Rencana kontrol / SPRI | Dokter membuat jadwal kontrol | Sinkron |
| VC-07 | Rujukan keluar / rujuk balik | Dokter merujuk | Sinkron |
| VC-08 | Monitoring (kunjungan, klaim, histori pelayanan peserta) | Petugas klaim | Sinkron |
| VC-09 | Approval/pengajuan penjaminan khusus (bila berlaku) | Petugas | Sinkron |

### 3.2 Alur pendaftaran pasien BPJS (konseptual)

```
Pasien datang / check-in dari Mobile JKN
  → Petugas cari pasien (No. RM / NIK / No. kartu)
  → VC-01 Cek kepesertaan → status aktif? kelas? 
      ├─ tidak aktif → tawarkan pasien umum / arahkan ke BPJS
  → VC-02 Validasi rujukan (masa berlaku, poli tujuan) atau surat kontrol
  → Buat Encounter (status arrived) + pilih DPJP (kode HFIS)
  → VC-04 Insert SEP → simpan nomor SEP di bpjs_seps & encounter
  → Cetak SEP → Antrean poli (lihat §4)
```

### 3.3 Data & mapping

- Mapping poli lokal ↔ kode poli BPJS; dokter ↔ kode DPJP/HFIS; diagnosa awal ICD-10.
- Cache referensi berumur pendek; data kepesertaan tidak disimpan permanen melebihi kebutuhan (minimisasi data).

---

## 4. Antrean FKRTL (Antrean Online BPJS / Mobile JKN)

**Tujuan:** sinkronisasi antrean dan waktu layanan dengan sistem antrean BPJS, termasuk pendaftaran dari Mobile JKN.

### 4.1 Arah integrasi

| Arah | Konsep |
|---|---|
| SIM → BPJS | Tambah antrean (pendaftaran on-site), update waktu task ID, batal antrean, kirim jadwal/referensi poli & dokter, tambah antrean farmasi (bila berlaku) |
| BPJS → SIM | Web service yang **disediakan SIM** dan dipanggil BPJS/Mobile JKN untuk ambil antrean, status antrean, sisa antrean, check-in, batal — memerlukan endpoint publik aman (token) dari SIM |

### 4.2 Task ID (konsep alur waktu layanan)

| Task | Arti (konsep) | Sumber waktu di SIM |
|---|---|---|
| 1 | Mulai tunggu admisi | Check-in / ambil nomor |
| 2 | Mulai layanan admisi | Petugas memanggil |
| 3 | Selesai admisi / mulai tunggu poli | SEP terbit / registrasi selesai |
| 4 | Mulai layanan poli | Dokter/perawat memanggil |
| 5 | Selesai poli / mulai tunggu farmasi | Encounter selesai di poli |
| 6 | Mulai layanan farmasi | Resep diproses |
| 7 | Selesai layanan farmasi | Obat diserahkan |
| 99 | Batal | Pembatalan |

`encounters.status_history[]` menjadi sumber timestamp; pengiriman via outbox (asinkron).

### 4.3 Catatan

- Kuota JKN/non-JKN per jadwal dokter harus konsisten antara SIM dan yang dilaporkan ke BPJS.
- Endpoint yang dipanggil BPJS harus ber-rate limit, terautentikasi, dan tidak membuka data selain yang diperlukan.
- Indikator kinerja antrean (waktu tunggu) dapat dimanfaatkan di dashboard.

---

## 5. iCare JKN

**Tujuan:** memungkinkan dokter melihat riwayat pelayanan peserta JKN lintas faskes (sesuai hak akses yang diberikan BPJS) saat pemeriksaan.

| Aspek | Konsep |
|---|---|
| Pemicu | Tombol "Riwayat iCare" pada layar pemeriksaan pasien BPJS |
| Input | Nomor kartu peserta + kode dokter (DPJP/HFIS) |
| Output | URL/halaman riwayat yang ditampilkan di jendela/iframe terpisah |
| Hak akses | Hanya role Dokter yang sedang menangani encounter pasien tersebut |
| Audit | Setiap akses iCare dicatat (dokter, pasien, waktu, alasan = encounter aktif) |
| Mode | Sinkron, tanpa menyimpan konten riwayat ke database lokal |

---

## 6. SATUSEHAT

**Tujuan:** interoperabilitas data kesehatan dengan platform SATUSEHAT Kemenkes (kewajiban fasyankes terkait rekam medis elektronik).

### 6.1 Mekanisme umum

| Aspek | Konsep |
|---|---|
| Standar | HL7 FHIR R4 (REST/JSON) |
| Autentikasi | OAuth2 client credentials (`client_id`, `client_secret`) → access token berumur terbatas (di-cache sampai kedaluwarsa) |
| Identitas faskes | Organization ID faskes dari SATUSEHAT |
| Lingkungan | Sandbox/development, staging, production |
| Kode | Terminologi sesuai ketentuan SATUSEHAT (ICD-10, LOINC, SNOMED CT, KFA, dll — dikonfirmasi per resource) |

### 6.2 Urutan onboarding data master

1. **Organization** — daftarkan/rekam struktur organisasi klinik (sub-organisasi poli bila diperlukan).
2. **Location** — poli/ruangan, terhubung ke Organization.
3. **Practitioner** — lookup ID via NIK tenaga kesehatan → simpan `ihs_id`.
4. **Patient** — lookup ID via NIK pasien → simpan `ihs_number`; bila tidak ditemukan, ikuti ketentuan pembuatan (mis. bayi baru lahir via NIK ibu).

### 6.3 Alur pengiriman data kunjungan (konseptual)

```
Encounter dibuat (arrived)      → kirim Encounter (status arrived)
Pemeriksaan (in-progress)       → update Encounter; kirim Observation (tanda vital)
Diagnosis ditetapkan            → kirim Condition (refer Encounter)
Tindakan                        → kirim Procedure
Resep                           → kirim MedicationRequest (kode KFA)
Obat diserahkan                 → kirim MedicationDispense
Encounter selesai (finished)    → update Encounter (finished, diagnosis terkait)
```

Semua lewat outbox; hasil (ID resource SATUSEHAT) disimpan di `satusehat_sync`. Kegagalan (mis. pasien tanpa IHS number, kode obat belum dimapping KFA) muncul di dashboard "Antrean SATUSEHAT gagal" untuk ditindaklanjuti.

### 6.4 Fase pengiriman

| Tahap | Resource |
|---|---|
| SS-1 | Organization, Location, Practitioner, Patient (lookup) |
| SS-2 | Encounter, Condition |
| SS-3 | Observation (tanda vital), Procedure |
| SS-4 | MedicationRequest, MedicationDispense (setelah mapping KFA) |
| SS-5 | Resource lain sesuai kewajiban terbaru (mis. Composition/diet, ServiceRequest/DiagnosticReport, Immunization, data KIA) |

---

## 7. Modul Klaim

**Tujuan:** mendukung proses klaim pelayanan pasien JKN dan penjamin lain secara tertib dan tertelusur.

### 7.1 Klaim JKN FKRTL (konseptual)

```
Encounter BPJS selesai + SEP aktif
  → Petugas casemix memvalidasi kelengkapan:
       diagnosis (ICD-10) & tindakan (ICD-9-CM) terkoding, resume medis, berkas pendukung
  → Input/kirim data ke E-Klaim INA-CBG (Kemenkes) → grouping → tarif INA-CBG
  → Finalisasi & kirim klaim online (sesuai mekanisme yang berlaku)
  → Pantau status verifikasi BPJS (layak / pending / tidak layak) via monitoring VClaim
  → Tindak lanjut pending (lengkapi berkas, koreksi koding)
  → Pembayaran diterima → rekonsiliasi dengan piutang di modul Billing
```

### 7.2 Komponen

| Komponen | Fungsi |
|---|---|
| Worklist klaim | Daftar SEP per periode & status kelengkapan |
| Koding casemix | Diagnosis/tindakan untuk klaim (terpisah dari catatan klinis asli, dengan jejak perubahan) |
| Berkas klaim | Kumpulan dokumen (SEP, resume, hasil penunjang, rincian biaya) di object storage |
| Adapter E-Klaim | Integrasi ke web service E-Klaim INA-CBG (atau ekspor/impor terstruktur bila web service tidak tersedia) |
| Status & rekonsiliasi | Status per klaim, selisih tarif RS vs INA-CBG, piutang & pembayaran |
| Laporan | Klaim per periode, pending, tingkat kelayakan |

### 7.3 Klaim penjamin non-JKN

Asuransi swasta/perusahaan: invoice ke penjamin, berkas pendukung, status piutang — tanpa integrasi API pada fase awal (ekspor dokumen).

---

## 8. Risiko Integrasi

| ID | Risiko | Dampak | Mitigasi |
|---|---|---|---|
| IR-01 | Perubahan versi/spesifikasi API BPJS atau SATUSEHAT | Tinggi | Adapter berversi, test kontrak, pantau pengumuman resmi |
| IR-02 | Layanan eksternal down/lambat | Tinggi | Timeout, circuit breaker, outbox & retry, prosedur manual |
| IR-03 | Kredensial bocor atau kedaluwarsa | Tinggi | Secret store, rotasi, alert saat 401 |
| IR-04 | Waktu server tidak sinkron → signature BPJS ditolak | Sedang | NTP, monitoring error signature |
| IR-05 | Data master tidak termapping (poli, dokter, KFA) | Sedang | Layar mapping, validasi sebelum go-live |
| IR-06 | Pasien tanpa NIK / IHS tidak ditemukan | Sedang | Alur khusus bayi & pasien tanpa identitas, antrean tindak lanjut |
| IR-07 | Data ganda terkirim (retry) | Sedang | Idempotency key, simpan ID resource eksternal |
| IR-08 | Ketidaksesuaian data SIM vs BPJS (kuota, task ID) | Sedang | Rekonsiliasi harian, dashboard selisih |
| IR-09 | Proses perizinan/PKS & sertifikasi bridging memakan waktu | Tinggi (jadwal) | Mulai administrasi kredensial sejak Fase 0 |
| IR-10 | Payload log memuat data sensitif | Tinggi | Masking di logger, retensi log terbatas |

---

## 9. Prasyarat dari Klinik (sebelum implementasi integrasi)

| No | Prasyarat | Untuk |
|---|---|---|
| P-01 | Kerja sama BPJS Kesehatan & kode faskes | VClaim, Antrean, iCare, Klaim |
| P-02 | Kredensial development (cons-id, secret-key, user_key) per layanan BPJS | Pengujian |
| P-03 | Registrasi SATUSEHAT: Organization ID, client_id, client_secret (sandbox lalu production) | SATUSEHAT |
| P-04 | Data tenaga kesehatan (NIK, STR, SIP, kode HFIS) — dikelola klinik, tidak dibagikan ke alat AI | Mapping |
| P-05 | Instalasi & akses E-Klaim INA-CBG | Klaim |
| P-06 | IP publik statis / domain untuk endpoint yang dipanggil BPJS (Antrean) | Antrean |

Kredensial akan dimasukkan melalui secret store aplikasi, **tidak** melalui chat atau commit.

## Runtime konfigurasi bridging

Konfigurasi berada di environment server API. Contoh nama variabel tersedia di `apps/api/.env.example`. Masukkan nilai asli di secret store atau konfigurasi privat server. Panel BPJS dan SATUSEHAT menampilkan kelengkapan parameter kepada ADMIN tanpa menyertakan nilai kredensial.

| Profil | Parameter server per lingkungan | Aktivasi |
|---|---|---|
| BPJS | `BPJS_DEV_*` atau `BPJS_PROD_*` memuat PPK, consumer ID, secret, dan pasangan base URL serta user key untuk VClaim, Antrean, dan Aplicares. Isi hanya produk yang diberikan BPJS cabang. | Pilih `BPJS_ENVIRONMENT=DEV\|PROD` dan set `BPJS_BRIDGE_MODE=LIVE_BPJS` setelah siap. Default `SANDBOX_MOCK`. |
| SATUSEHAT | `SATUSEHAT_STAGING_*` atau `SATUSEHAT_PROD_*` memuat Organization ID, Client ID, Client Secret, OAuth base URL, dan FHIR base URL. | Pilih `SATUSEHAT_ENVIRONMENT=STAGING\|PROD` setelah siap. Default `OFF`. |
| Worker | Outbox PostgreSQL yang sama dengan aplikasi. | `INTEGRATION_WORKER_ENABLED=true` mengaktifkan polling. Default `false`. |

### Kemampuan runtime yang disiapkan

- **VClaim.** Pencarian peserta berdasarkan nomor kartu atau NIK, pencarian rujukan, dan pembacaan status fingerprint menggunakan client server dengan tanda tangan HMAC, timeout, serta penanganan respons AES/LZ-String. Endpoint fingerprint hanya membaca status verifikasi BPJS, tanpa mengambil data sidik jari.
- **Antrean BPJS.** Petugas menjadwalkan Task ID untuk registrasi BPJS dengan kode booking resmi dan waktu kejadian asli. Worker memakai urutan per booking dan menyimpan hasil pengiriman. Satu booking dapat memiliki beberapa Task ID. Kode booking simulasi dan payload lama tanpa profil pengiriman tidak diproses worker.
- **SATUSEHAT.** OAuth client credentials server-to-server dan pencarian IHS pasien melalui MPI. Worker membaca NIK dari pasien lokal yang dirujuk, lalu menyimpan pemetaan jika hasil tunggal dan konsisten. Pencarian tidak membuat resource Patient baru. Kecocokan IHS yang meragukan masuk penelaahan.
- **Outbox.** Payload baru terikat ke target, profil, URL, dan akun organisasi. Event yang pasti bisa dicoba ulang memakai jeda bertahap. Respons tulis yang ambigu atau lease yang kedaluwarsa diberi status `NEEDS_REVIEW` untuk rekonsiliasi. Panel kesiapan hanya memeriksa konfigurasi lokal.

### Uji adapter dengan API tiruan HTTPS

Jalankan `npm --prefix apps/api run test:bridging` setelah migrasi pada PostgreSQL lokal dengan nama database berakhiran `_test`. Tes memerlukan Node.js sesuai `.nvmrc` dan OpenSSL. Suite `test:integration` juga menjalankannya.

Tes membuka server HTTPS sementara di loopback, menghasilkan sertifikat dan kredensial sintetis, lalu mengirim permintaan dari aplikasi melalui jalur jaringan. Profil BPJS DEV dan SATUSEHAT STAGING dipakai untuk menjalankan adapter dan worker. Pengalihan SATUSEHAT ke API tiruan hanya berlaku di proses tes. Permintaan HTTP dari tes dibatasi ke kedua server lokal.

| Adapter | Skenario uji |
|---|---|
| VClaim | Validasi HMAC, dekripsi AES-256-CBC dan dekompresi LZ-String untuk respons peserta, penanganan penolakan rujukan, dan pemblokiran penerbitan SEP pada mode eksternal. |
| Antrean BPJS | Task berurutan, duplikasi permintaan tidak membuat baris baru, HTTP 429 diulang, dan HTTP 503 untuk operasi tulis masuk `NEEDS_REVIEW`. |
| SATUSEHAT | OAuth2 client credentials, perbarui token saat HTTP 401, baca Bundle Patient, dan simpan pemetaan IHS dari hasil tunggal. |

UAT dengan endpoint resmi masih diperlukan untuk memverifikasi kontrak penyedia, kredensial, jaringan, dan kebijakan fasilitas.

### Dependensi sebelum koneksi produksi

1. Gunakan database terpisah untuk pengujian dan produksi. Profil nonproduksi pada worker hanya memproses data sintetis. Profil produksi menolak event untuk data bertanda dummy.
2. Konfirmasi hostname, whitelist IP keluar, dan ketentuan sertifikat dengan penyedia. API masuk untuk Mobile JKN memerlukan setup endpoint HTTPS, autentikasi, dan persetujuan jaringan tersendiri. Menyimpan URL provider tidak membuka endpoint masuk.
3. Gunakan katalog resmi yang diberikan BPJS cabang untuk melengkapi penerbitan dan pembatalan SEP, pemicu Task ID otomatis, callback Mobile JKN, serta operasi Aplicares.
4. Validasi resource, referensi ID dan terminologi sesuai playbook SATUSEHAT sebelum mengaktifkan pengiriman klinis. Bundle lokal bertanda simulasi tetap disimpan lokal dan tidak dikirim worker ini.
5. Migrasi `20261209010000_bpjs_booking_task_key` memperbarui indeks task antrean dan diperlukan sebelum worker dipakai. Migrasi telah diverifikasi pada PostgreSQL lokal dengan data sintetis. Aktivasi worker pada server memerlukan UAT penyedia.

Rujukan penyedia:

- [Pengajuan dan verifikasi akses SATUSEHAT](https://satusehat.kemkes.go.id/platform/docs/id/api-catalogue/authentication/registration/)
- [Autentikasi SATUSEHAT](https://satusehat.kemkes.go.id/platform/docs/id/api-catalogue/authentication/)
- [Endpoint SATUSEHAT staging dan produksi](https://satusehat.kemkes.go.id/platform/docs/id/postman-workshop/endpoint-information/)
