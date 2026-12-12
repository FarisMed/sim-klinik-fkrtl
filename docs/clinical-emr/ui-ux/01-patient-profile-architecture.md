# Patient Profile Architecture — SIM Klinik Utama FKRTL

Versi: 1.0 | Tanggal: 2026-12-12 | Branch: feature/clinical-emr-soap

Status: Konsep UI disetujui pemilik; spesifikasi implementasi menunggu EMR-01 dan rekonsiliasi. Acuan: [Unified EMR Architecture](../00-unified-emr-architecture.md). Tidak ada perubahan aplikasi atau database melalui dokumen ini.

## Keputusan desain
Patient Profile adalah pusat navigasi EMR: satu identitas tetap, empat tab utama, konteks pelayanan dinamis. Overview merupakan landing default saat membuka profil dari pencarian; dari antrean dokter dapat deep-link ke Encounter yang dipilih. Desain berlaku untuk Umum, Obgyn, Anak dan spesialis berikutnya. Rawat inap/persalinan merupakan target ekstensi, bukan fitur yang dianggap sudah tersedia.

## Struktur
```mermaid
flowchart TD
  G[Global navigation / Antrean / Pencarian] --> P[Patient Profile Layout]
  P --> B[Sticky Patient Banner]
  P --> T[Main tabs]
  T --> O[Overview]
  T --> E[Active Encounter]
  T --> D[Penunjang dan Dokumen]
  T --> F[Keluarga dan Neonatus]
  E --> S[Specialty Registry]
  S --> U[Umum]
  S --> B2[Obgyn]
  S --> A[Anak]
  S --> I[Rawat inap / Persalinan - lanjutan]
```

PatientContext berisi patientId dan summary yang diotorisasi; EncounterContext berisi encounterId, poli, jenis layanan, status, practitioner dan permission. Jangan mengubah patientId ketika mengubah workspace. Konteks berasal dari server, bukan pilihan bebas UI. Jika tidak ada encounter aktif, tampilkan empty state; jangan membuat encounter otomatis. Jika beberapa aktif, minta pemilihan eksplisit. Route konseptual /clinical/patients/:patientId/{overview,encounters/:encounterId,documents,family}; adaptasikan ke routing aktual setelah audit. Deep-link wajib memeriksa relasi dan hak akses.

## Layout
Navigasi global dapat dilipat. Banner dan tab sticky tanpa menutupi fokus keyboard. Desktop: konten utama dan panel copilot opsional; tablet: panel sebagai drawer; ponsel: satu kolom dan tab yang dapat digulir, tanpa kehilangan alert kritis. Gunakan design tokens enterprise medis yang konsisten, bukan aplikasi terpisah. Bahasa Indonesia sebagai label utama; istilah klinis Inggris bila membantu.

## Penerimaan
- Empat tab konsisten untuk seluruh poli; identitas tetap ketika tab berubah.
- Refresh/back/deep-link mempertahankan konteks yang valid tanpa membuka pasien lain.
- Perpindahan pasien atau encounter dengan draft kotor meminta simpan/buang/batal; reset cache dan copilot sesuai konteks.
- Loading, kosong, error, akses ditolak dan data stale dibedakan; tidak memakai data dummy sebagai fallback klinis.
- Fokus keyboard, zoom, kontras, target sentuh dan pembaca layar diverifikasi terhadap target WCAG 2.2 AA; bukan klaim kepatuhan saat ini.
