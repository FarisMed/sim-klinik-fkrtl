# Evaluasi Consistency Review Stage 2 — SIM Klinik Utama FKRTL

| Atribut | Nilai |
|---|---|
| Dokumen | docs/reviews/consistency-review-stage2-evaluation.md |
| Tanggal | 2026-11-30 |
| Dievaluasi | docs/reviews/consistency-review-stage2.md |
| Sumber pembanding | docs/blueprint.md, README.md, docs/architecture.md v0.3, docs/architecture-decisions.md v0.2.2, docs/database-design.md v0.3.1, docs/integration-specification.md v0.3.1, docs/technology-stack.md v0.3 |
| Status | Laporan evaluasi. Tidak ada ADR yang diubah, tidak ada implementasi, tidak ada deployment, tidak ada data pasien nyata |

Prioritas: **P0** = blocking sebelum implementasi · **P1** = blocking sebelum modul terkait dibangun · **P2** = dapat ditangani pada fase berikutnya.
Label: **[ASUMSI]** perlu validasi · **[BELUM-TERVERIFIKASI]** belum dikonfirmasi ke sumber resmi · **[OPEN]** perlu keputusan pemilik.

---

## 1. Temuan Utama tentang Basis Evaluasi

| ID | Temuan | Prioritas |
|---|---|---|
| E-00 | Di GitHub `main`, `docs/architecture.md` masih **v0.1 (Bahasa Indonesia, MongoDB)** dengan blob `5195eb9`. Dokumen v0.2/v0.3 (architecture, architecture-decisions, database-design, integration-specification, technology-stack, consistency-review-stage2) **belum tersimpan di repository** karena kartu commit belum disetujui. Akibatnya: (a) consistency review dibuat terhadap salinan kerja, bukan terhadap repository; (b) "sumber kebenaran" di GitHub tidak sesuai dengan dokumen yang direview; (c) reviewer lain (ChatGPT/Claude) tidak bisa memverifikasinya. | **P0** |

---

## 2. Apakah Consistency Review Mengidentifikasi Ketidaksesuaian dengan Benar?

**Kesimpulan:** sebagian besar temuan (D-01 s.d. D-12) valid dan relevan. Namun ada temuan yang terlewat dan beberapa pernyataan status yang tidak akurat.

### 2.1 Temuan review yang valid

D-01 (kode modul), D-02 (kepemilikan resep), D-04 (sub-encounter), D-06 (alergi), D-07 (eksklusivitas alokasi), D-08 (piutang penjamin), D-09 (semantik KIA), D-11 (mapping FHIR), D-12 (paket spesifikasi modul): **valid**.

### 2.2 Ketidaksesuaian yang terlewat oleh review

| ID | Dokumen | Ketidaksesuaian | Prioritas |
|---|---|---|---|
| M-01 | ADR-005 vs architecture §9.1 / database §13 | ADR-005 masih menulis "hash chain per partition" secara inline, sedangkan architecture v0.3 dan database v0.3.1 memakai *sealing job* (`audit.seal`). Teks ADR belum diselaraskan | P1 |
| M-02 | technology-stack §1 vs database §1 | Daftar ekstensi di technology-stack hanya `pg_trgm`, belum mencantumkan `btree_gist` | P2 |
| M-03 | blueprint (UI specification wajib) vs semua dokumen | Belum ada spesifikasi UI/alur layar sama sekali; review hanya menyebut paket spesifikasi secara umum | P0 (proses) |
| M-04 | database §6 | Tidak ada **header resep** (`pharmacy.prescription`: nomor resep, penulis, tanggal, tanda tangan, iterasi). `medication_request` hanya per item, sehingga satu resep belum bisa direpresentasikan sebagai satu dokumen | P1 |
| M-05 | database §7 | Sumber biaya konsultasi/jasa dokter belum jelas: `charge_item.source_type` tidak memuat `consultation`/`encounter` | P1 |
| M-06 | database §5 vs alur klinik | Aturan untuk pasien yang mengunjungi dua poli pada hari yang sama belum ditetapkan (dua registrasi atau satu registrasi dengan sub-encounter); hal ini memengaruhi SEP dan antrean BPJS | P1 |
| M-07 | architecture §8.1 | Matriks RBAC belum memuat baris untuk data Obgyn/Pediatri, hasil penunjang, alergi, dan imunisasi (hanya disebut sebagai [OPEN]) | P1 |

### 2.3 Pernyataan status yang tidak akurat di dalam review

| ID | Pernyataan di review | Fakta | Koreksi |
|---|---|---|---|
| S-01 | §6: "docs/architecture.md 0.3 (unchanged)" dan D-02/D-03/D-05 "fix in v0.3.1 at next revision" | Koreksi D-02/D-03/D-05 sudah dimasukkan ke salinan kerja architecture v0.3 (kartu commit tertunda), sementara banner dokumen masih menyebut "pending for v0.3.1" | Selaraskan: beri versi v0.3.1 **atau** tetapkan bahwa v0.3 sudah memuat koreksinya |
| S-02 | §1: "only architecture v0.1 in repo" | Benar, dan kondisi ini masih berlaku | Tetap P0 |

---

## 3. Pemeriksaan Koreksi D-02, D-03, D-05

| Koreksi | Isi di salinan kerja architecture v0.3 | Konsisten dengan sumber? | Catatan |
|---|---|---|---|
| D-02 Kepemilikan resep oleh PHA | Tabel modul: PHA `prescription.create/review()`, PHA menerbitkan `PrescriptionIssued`; `PrescriptionIssued` dihapus dari CLN | **Ya** dengan database §6 (schema `pharmacy`) dan integration §7.5 | Belum ada di GitHub (E-00); header resep belum ada (M-04) |
| D-03 Ekstensi PostgreSQL | `pg_trgm`, `btree_gist`; enkripsi di aplikasi | **Ya** dengan database §1; **belum** dengan technology-stack (M-02) | — |
| D-05 Rujukan lifecycle | Merujuk database §5, §6.3, §7.3 dan integration §6 | **Ya** | — |

---

## 4. Spesifikasi yang Masih Kurang — Obgyn dan Pediatri

Entitas dasar sudah ditambahkan (database v0.3.1 §5.2a). Yang masih kurang:

| ID | Area | Kekurangan | Prioritas |
|---|---|---|---|
| OB-01 | Obgyn | Standar jadwal kunjungan ANC dan isi layanan minimal sesuai pedoman Kemenkes yang berlaku [ASUMSI – divalidasi dokter SpOG/bidan] | P1 |
| OB-02 | Obgyn | Skrining ibu hamil (mis. HIV, sifilis, hepatitis B, Hb, golongan darah) sebagai order/hasil terstruktur | P1 |
| OB-03 | Obgyn | Instrumen skor risiko kehamilan yang dipakai klinik [OPEN] | P1 |
| OB-04 | Obgyn | Status imunisasi tetanus ibu; konseling KB pascapersalinan | P2 |
| OB-05 | Obgyn | Lingkup layanan: apakah Klinik Utama melakukan persalinan/tindakan (memengaruhi kebutuhan rawat inap/partograf) [OPEN] | P0 (lingkup) |
| OB-06 | Obgyn | Template laporan USG dan lampiran gambar; kontrol akses data kesehatan reproduksi yang sensitif | P1 |
| PD-01 | Pediatri | **Dosis berbasis berat badan** (mg/kg) dan batas dosis maksimum anak pada resep — belum ada field berat badan acuan/perhitungan dosis | **P1** (keselamatan pasien) |
| PD-02 | Pediatri | Standar antropometri dan versi kurva pertumbuhan yang dipakai [ASUMSI: standar nasional yang berlaku – diverifikasi] | P1 |
| PD-03 | Pediatri | Jadwal imunisasi nasional sebagai konfigurasi, deteksi imunisasi tertunda, KIPI (kejadian ikutan pasca imunisasi) | P1 |
| PD-04 | Pediatri | Instrumen skrining perkembangan yang dipakai [OPEN] | P2 |
| PD-05 | Pediatri | Wali/pendamping anak dan persetujuan (consent) oleh wali | P1 |
| PD-06 | Pediatri | Registrasi bayi baru lahir dan penjaminan BPJS bayi (menggunakan data ibu pada periode awal) [BELUM-TERVERIFIKASI] | P1 |

---

## 5. Evaluasi Workflow BPJS (Registrasi → Klaim)

```mermaid
flowchart LR
    A[Booking Mobile JKN / datang langsung] --> B[Cek kepesertaan]
    B --> C[Validasi rujukan / surat kontrol]
    C --> D[Verifikasi identitas peserta?]
    D --> E[Registrasi + SEP]
    E --> F[Antrean poli + task ID]
    F --> G[Encounter + diagnosis/tindakan]
    G --> H[Resep → farmasi → task 6-7]
    H --> I[Rencana kontrol / rujuk balik]
    I --> J[Koding casemix → E-Klaim → pengajuan]
    J --> K[Verifikasi / pending / bayar → piutang]
```

| ID | Celah | Prioritas |
|---|---|---|
| BP-01 | Langkah **verifikasi identitas peserta** di loket (mis. biometrik/sidik jari/wajah bila diwajibkan BPJS) belum dirancang [BELUM-TERVERIFIKASI] | P1 |
| BP-02 | Rujukan internal antarpoli pada hari yang sama: apakah perlu SEP terpisah? (terkait M-06) [BELUM-TERVERIFIKASI] | P1 |
| BP-03 | Kebijakan "SEP pending" saat VClaim tidak tersedia masih [OPEN]; risiko klaim tidak sah bila pelayanan berlanjut tanpa SEP | P1 |
| BP-04 | Sinkronisasi kuota jadwal dokter dengan Mobile JKN (perubahan jadwal, dokter berhalangan) belum dirancang | P1 |
| BP-05 | Penanganan klaim *pending*/dispute dan pengajuan ulang belum dirinci (dokumen, tenggat) | P2 |
| BP-06 | Rekonsiliasi tarif INA-CBG dengan biaya riil dan pelaporan selisih ada di konsep, tetapi belum memiliki entitas laporan | P2 |
| BP-07 | Semua kapabilitas BPJS masih [BELUM-TERVERIFIKASI] (register V-01…V-08 kosong) | **P0** sebelum modul INT-BPJS |

---

## 6. Evaluasi Workflow SATUSEHAT dan Mapping FHIR R4

| ID | Celah | Prioritas |
|---|---|---|
| SS-01 | Mode pengiriman (real-time per event vs. batch) dan batas waktu pengiriman yang diwajibkan belum ditetapkan [OPEN/BELUM-TERVERIFIKASI] | P1 |
| SS-02 | Pemakaian FHIR `Bundle` (transaksi) vs. resource satu per satu belum dievaluasi [BELUM-TERVERIFIKASI] | P1 |
| SS-03 | Mapping KFA untuk obat racikan (compound) dan alat kesehatan | P1 |
| SS-04 | Koreksi data setelah merge/unmerge pasien di SATUSEHAT (kemampuan update/void resource) [BELUM-TERVERIFIKASI] | P1 |
| SS-05 | Profil data ibu dan anak (ANC, imunisasi, pertumbuhan) dan kode wajibnya | P1 |
| SS-06 | Prasyarat organisasi/lokasi/praktisi harus terdaftar sebelum go-live: perlu checklist onboarding | P2 |

---

## 7. Evaluasi Keamanan, RBAC, Audit, Akses Rekam Medis, Break-glass

| ID | Temuan | Prioritas |
|---|---|---|
| SEC-01 | **Celah waktu sealing:** baris audit di antara dua seal secara teori bisa diubah oleh pihak dengan hak superuser database sebelum di-seal | P1 |
| SEC-02 | Admin database/cloud (superuser) dapat melewati REVOKE/trigger. Perlu pemisahan tugas DBA, log audit database tingkat platform, dan ekspor seal ke penyimpanan write-once | P1 |
| SEC-03 | Rotasi kunci HMAC mengharuskan perhitungan ulang seluruh blind index; perlu prosedur dual-index selama masa transisi | P1 |
| SEC-04 | Workstation bersama: belum ada desain "ganti pengguna cepat" yang tetap aman (badge/PIN + 2FA berkala) [OPEN] | P1 |
| SEC-05 | Break-glass: role yang berhak, durasi, dan SLA review masih [OPEN]; notifikasi butuh kanal (email/in-app) | P1 |
| SEC-06 | Volume `audit.access_event` tinggi: perlu estimasi kapasitas, partisi, dan retensi | P2 |
| SEC-07 | Data sensitif khusus (kesehatan reproduksi, HIV, kesehatan jiwa) belum punya tingkat akses tambahan | P1 |
| SEC-08 | Status hukum tanda tangan elektronik untuk catatan bertanda tangan [OPEN – legal] | P1 |

---

## 8. Apakah Database Design Mendukung Workflow Klinik Secara Realistis?

**Kesimpulan:** secara umum **ya** untuk rawat jalan, farmasi, billing, dan integrasi. Celah realistis yang perlu ditutup: M-04 (header resep), M-05 (biaya konsultasi), M-06 (multi-poli dalam satu hari), PD-01 (dosis anak), PD-05 (wali), BP-01 (verifikasi peserta). Selain itu:

| ID | Celah | Prioritas |
|---|---|---|
| DB-01 | Pembagian jasa medis/remunerasi dokter (fee sharing) belum dimodelkan | P2 |
| DB-02 | Pembulatan pembayaran tunai dan ketentuan pajak/meterai pada kuitansi [OPEN] | P2 |
| DB-03 | Pengadaan obat (purchase order, pemasok, retur) baru sebagian | P2 |
| DB-04 | Estimasi volume data (kunjungan/hari) untuk ukuran partisi dan index belum ada | P2 |

---

## 9. Keputusan yang Belum Boleh Dibuat Sebelum Feasibility Test

| Keputusan | Feasibility test yang diperlukan |
|---|---|
| ADR-001 PostgreSQL sebagai database utama | Uji konektivitas dari preview dan dari deployment Emergent ke PostgreSQL eksternal (data dummy) |
| ADR-010 lokasi hosting / Opsi A vs. B | Konfirmasi region/residensi data Emergent; uji egress IP statis |
| ADR-008 penyedia autentikasi final | Uji Emergent-managed auth di luar Emergent atau PoC adapter OIDC |
| Hosting endpoint callback Antrean | Uji endpoint publik dan IP statis pada opsi deployment terpilih |
| Mode pengiriman SATUSEHAT (real-time/batch, Bundle) | Uji sandbox SATUSEHAT dengan data dummy |
| Penyedia KMS/secret store | Bergantung pada opsi hosting |
| Alat BI | Bergantung pada hosting dan katalog KPI |

---

## 10. Risiko Baru

| ID | Risiko | Dampak | Mitigasi |
|---|---|---|---|
| NR-01 | Dokumentasi di GitHub tertinggal dari salinan kerja (E-00) | Tinggi | Commit seluruh dokumen sebelum review berikutnya |
| NR-02 | Kesalahan dosis anak karena tidak ada dukungan dosis berbasis berat badan | Tinggi | PD-01 |
| NR-03 | Klaim BPJS ditolak karena alur verifikasi peserta/SEP tidak sesuai ketentuan | Tinggi | BP-01, BP-03, register verifikasi |
| NR-04 | Manipulasi audit oleh superuser sebelum di-seal | Sedang | SEC-01, SEC-02 |
| NR-05 | Kebocoran data sensitif kesehatan reproduksi/anak | Tinggi | SEC-07, matriks RBAC (M-07) |
| NR-06 | Lingkup layanan Obgyn tidak jelas (persalinan/tindakan) sehingga desain berubah besar | Tinggi | OB-05 |
| NR-07 | Ketergantungan pada satu reviewer dokumen yang tidak tersimpan | Sedang | Alur commit dan PR yang konsisten |

---

## 11. Koreksi Dokumentasi yang Diperlukan (dipisahkan dari rekomendasi)

Koreksi berikut **diusulkan, belum diterapkan**, dan menunggu persetujuan pemilik:

| No | Dokumen | Koreksi |
|---|---|---|
| K-01 | Semua dokumen v0.2/v0.3 | Commit ke GitHub `main` (E-00) |
| K-02 | consistency-review-stage2.md §6 | Perbaiki status architecture (S-01) |
| K-03 | architecture.md | Hapus banner "pending for v0.3.1" atau naikkan versi ke v0.3.1 |
| K-04 | architecture-decisions.md ADR-005 | Selaraskan dengan desain sealing (M-01), tanpa mengubah status |
| K-05 | technology-stack.md §1 | Tambahkan `btree_gist` (M-02) |
| K-06 | database-design.md | Tambah `pharmacy.prescription` (header resep), `source_type=consultation`, aturan multi-poli, berat badan acuan dan perhitungan dosis anak, wali anak (M-04, M-05, M-06, PD-01, PD-05) |

## 12. Rekomendasi (bukan koreksi)

1. Tetapkan lingkup layanan Obgyn dan Pediatri bersama dokter spesialis (OB-05) sebelum spesifikasi modul klinis.
2. Isi register verifikasi BPJS/SATUSEHAT dari dokumentasi resmi milik klinik.
3. Jalankan feasibility test (§9) setelah disetujui, hanya dengan data dummy.
4. Susun paket 8 spesifikasi untuk modul CORE dan PAT, termasuk spesifikasi UI (M-03).

---

## 13. Daftar Prioritas Tindakan

**P0 — blocking sebelum implementasi**
1. E-00 / K-01: commit seluruh dokumen ke GitHub.
2. M-03: paket spesifikasi CORE dan PAT (8 spesifikasi, termasuk UI).
3. OB-05: kepastian lingkup layanan Obgyn (persalinan/tindakan).
4. Feasibility test untuk ADR-001, ADR-008, ADR-010 (§9) sebelum memilih stack database dan hosting.
5. BP-07: register verifikasi BPJS diisi sebelum modul INT-BPJS (blocking untuk modul tersebut).

**P1 — blocking sebelum modul terkait dibangun**
M-01, M-04, M-05, M-06, M-07, OB-01, OB-02, OB-03, OB-06, PD-01, PD-02, PD-03, PD-05, PD-06, BP-01, BP-02, BP-03, BP-04, SS-01, SS-02, SS-03, SS-04, SS-05, SEC-01, SEC-02, SEC-03, SEC-04, SEC-05, SEC-07, SEC-08.

**P2 — dapat ditangani pada fase berikutnya**
M-02, OB-04, PD-04, BP-05, BP-06, SS-06, SEC-06, DB-01, DB-02, DB-03, DB-04.

---

## 14. Fase Berikutnya yang Diusulkan (perlu persetujuan pemilik)

**Fase 0-S (spesifikasi, tanpa kode):**
1. Commit dokumen dan koreksi K-01 s.d. K-06.
2. Paket spesifikasi CORE dan PAT.
3. Workshop lingkup Obgyn dan Pediatri.
4. Rencana feasibility test (konektivitas PostgreSQL, auth, hosting) dengan data dummy.
5. Mulai proses administrasi kredensial sandbox BPJS dan SATUSEHAT.
