# Active Encounter Workspace — SIM Klinik Utama FKRTL

Versi: 1.0 | Tanggal: 2026-12-12 | Branch: feature/clinical-emr-soap

Status: Konsep UI disetujui pemilik; spesifikasi implementasi menunggu EMR-01 dan rekonsiliasi. Acuan: [Unified EMR Architecture](../00-unified-emr-architecture.md). Tidak ada perubahan aplikasi atau database melalui dokumen ini.

## Alur dan layout
Encounter terpilih dari antrean/registrasi atau daftar aktif. Sidebar internal: SOAP, asesmen, diagnosis, tindakan, e-resep, penunjang, edukasi/kontrol. Area tengah memakai editor SOAP bersama dan extension registry. Copilot panel collapsible; footer status penyimpanan, simpan draft, preview, finalisasi bila berwenang.

Perawat/bidan mencatat asesmen dan TTV sesuai izin; dokter mereview data sumber, mengisi SOAP, diagnosis ICD-10 dan tindakan ICD-9-CM sesuai terminologi yang diwajibkan use case, membuat resep, memesan penunjang, lalu finalisasi. Terminologi dan mapping aktual harus diverifikasi EMR-12. Tidak otomatis mengambil ownership encounter karena menyimpan.

Draft autosave dengan debounce, status saving/saved/error/conflict, versi server, retry yang aman dan proteksi lost update. Jangan menampilkan saved sebelum konfirmasi server. Finalisasi memvalidasi core dan extension secara atomik; final read-only, koreksi via addendum. Perubahan resep dan penunjang mengikuti lifecycle masing-masing; tidak mengirim order ganda akibat retry. Handoff umum ke kasir lalu farmasi; BPJS ke farmasi untuk layanan dijamin sesuai aturan operasional.

Copilot mengikuti patientId dan encounterId, permission dan provenance; saran/draf harus diterima dokter secara eksplisit. Tidak auto-sign, auto-prescribe atau auto-diagnose. Tidak kirim PHI eksternal tanpa kebijakan yang disetujui.

## Penerimaan
Draft bertahan ketika berpindah tab sesuai kebijakan; konflik versi ditampilkan; user tanpa izin tidak dapat menulis via API; finalisasi tidak menyisakan data parsial; pergantian pasien menghapus state/copilot lama; final note tidak dapat diedit langsung.
