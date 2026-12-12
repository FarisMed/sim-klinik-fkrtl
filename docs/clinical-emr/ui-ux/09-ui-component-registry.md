# UI Component Registry and Delivery Plan — SIM Klinik Utama FKRTL

Versi: 1.0 | Tanggal: 2026-12-12 | Branch: feature/clinical-emr-soap

Status: Konsep UI disetujui pemilik; spesifikasi implementasi menunggu EMR-01 dan rekonsiliasi. Acuan: [Unified EMR Architecture](../00-unified-emr-architecture.md). Tidak ada perubahan aplikasi atau database melalui dokumen ini.

## Struktur konseptual
```text
clinical/
  patient-profile/
    PatientProfileLayout
    StickyPatientBanner
    PatientContextProvider
    PatientProfileTabs
    overview/
    encounters/
    documents/
    family/
  shared/
    ClinicalProblemList
    PatientTimeline
    AllergyAlert
    MedicationSummary
    SoapEditor
    ClinicalCopilot
  specialties/
    general/
    obgyn/
    pediatric/
  inpatient/
    labor-delivery/
```
Sesuaikan dengan frontend Next.js/React aktual; jangan memindahkan folder existing sebelum inventarisasi. Query/cache key mencakup patientId, encounterId bila perlu dan konteks akses; bersihkan data saat logout/pergantian pasien, cegah respons async lama menimpa konteks baru. Jangan persist PHI di storage browser tanpa kebijakan. Loading/error/empty/forbidden/conflict adalah komponen standar. Gunakan semantic tabs, keyboard navigation, focus management, label input, teks status dan responsive design.

## Roadmap UI
| ID | Deliverable | Prioritas | Hubungan EMR |
|---|---|---|---|
| UI-EMR-01 | Profile layout | P0 | EMR-03 |
| UI-EMR-02 | Sticky banner | P0 | EMR-03 |
| UI-EMR-03 | Main tabs | P0 | EMR-03 |
| UI-EMR-04 | Overview/problem list | P0 | EMR-03 |
| UI-EMR-05 | Active encounter | P0 | EMR-04 |
| UI-EMR-06 | General SOAP | P0 | EMR-06 |
| UI-EMR-07 | Obgyn | P0 | EMR-07 |
| UI-EMR-08 | Anak | P0 | EMR-08 |
| UI-EMR-09 | Timeline dan grafik | P1 | EMR-03/07/08 |
| UI-EMR-10 | Penunjang dan dokumen | P1 | EMR-10/12 |
| UI-EMR-11 | Keluarga dan neonatus | P1 | EMR-09 |
| UI-EMR-12 | Copilot | P2 | EMR-13 |
| UI-EMR-13 | Rawat inap | Lanjutan | Scope terpisah |
| UI-EMR-14 | Labor & delivery | Lanjutan | Scope terpisah |

EMR-01 memeriksa komponen, route, API, permission, existing workspace dan branch Obgyn. EMR-02 menetapkan model dan data contract. EMR-05 menyediakan registry sebelum workspace spesialis. Pengujian dasar keamanan/integritas selama implementasi; UAT komprehensif EMR-14. Skenario minimum: lintas poli, multi encounter, stale response, draft conflict, role/IDOR, keyboard, zoom, viewport desktop/tablet/mobile, alert alergi, final read-only, ibu-anak, error integrasi. Gunakan data sintetis. Tidak merge/deploy tanpa persetujuan.

## Keputusan terbuka
Route dan kontrak API aktual; ukuran banner/breakpoint setelah review perangkat; permission reveal NIK/IHS; policy autosave dan retention; sumber clinical problem list/medication/consent; standar klinis; desain rawat inap. Semua menunggu audit dan approval detail, bukan blocker dokumentasi konsep.
