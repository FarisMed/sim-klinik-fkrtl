# EMR-01 — UI Data Requirements Matrix

Version 1.0 | 2026-12-12 | Audited commit: 181605e926a6a92d0ba3cc789d8ba1d409e5a3ae

Status: Baseline audit documentation; read-only evidence, no implementation changes.

## Scope and method
Acuan normatif: [Unified EMR](../00-unified-emr-architecture.md) dan [9 dokumen UI](../ui-ux/01-patient-profile-architecture.md). Matriks ini pada tingkat field/group; field per formulir klinis dan kontrak final menunggu EMR-02. R=read; W=write via authorized workflow; D=derived. Tidak ada keputusan DDL baru.

| UI context | Data requirement | Scope / access | Source candidate |
|---|---|---|---|
| Banner | Nama, RM, gender, tanggal lahir, umur D | Patient R | pat_patients |
| Banner | Foto/inisial D; NIK masked/reveal; IHS | Patient R | inisial nama; identities; ihs_patient_id; foto gap |
| Banner | Golongan darah, rhesus, alergi dan status verifikasi | Patient R | pat_patients; alergi teks saja |
| Banner | Penjamin, poli, dokter, status, tipe/lokasi layanan | Encounter R | reg_registrations, cln_encounters, coverage, core |
| Banner | G/P/A, gestasi, HPL, episode aktif | Pregnancy R/D | obstetric assessment; episode/dating gap |
| Overview | Demografi, alamat, kontak, wali, consent/version/signatory | Patient R/W terpisah | PAT; consent gap |
| Overview | Masalah aktif/resolved, obat rutin, alergi | Patient R/W | diagnosis/resep historis tidak cukup |
| Overview | TTV, grafik, timestamp, penulis, unit | Longitudinal R | vital signs |
| Overview | Timeline tanggal, poli, dokter, status, encounter link | Longitudinal R | registration/encounter |
| Encounter | S/O/A/P, instruksi, follow-up, status, version, signer | Encounter R/W | cln_encounters |
| Encounter | TTV/antropometri, pemeriksaan fisik | Encounter R/W | vital signs; objective text |
| Encounter | ICD-10 diagnosis, ICD-9-CM tindakan, kuantitas | Encounter R/W | diagnosis/procedure, terminology |
| Encounter | Resep, obat, dosis, jumlah, rute, status dispensing, KFA | Encounter R/W | PHA + medicine mapping |
| Encounter | Addendum, alasan, penulis, waktu | Encounter R/W | cln_addendums |
| Obgyn | HPHT, G/P/A, gestasi, TFU, DJJ, USG teks | Encounter R/W | cln_obstetric_assessments |
| Obgyn | Episode, dating, risiko, ANC, PNC, riwayat obstetri, KB/ginekologi/fertilitas | Patient/episode/encounter R/W | gap structured; SOAP text bukan pengganti |
| Obgyn | Fetus identity, BPD/HC/AC/FL/EFW, placenta, fluid, report/attachment | Episode/fetus/encounter R/W | gap |
| Anak | BB, PB/TB, LK, metode, usia/usia koreksi, z-score dan versi kurva | Patient/encounter R/W/D | vital signs partial |
| Anak | Riwayat lahir, neonatal, nutrisi, feeding, skrining perkembangan, imunisasi | Patient/encounter R/W | gap structured |
| Dokumen | Lab LOINC, value/unit/ref/status, diagnostic report, citra | Encounter R/W | terminology only; result/report gap |
| Dokumen | Resume, consent, SKL, versi, lampiran, author | Patient/encounter R/W | signed encounter partial; document gap |
| Dokumen | SATUSEHAT resource ID, status, retry, timestamp | Resource R; retry authorized | int_ss_mappings/outbox |
| Keluarga | Relation, contact, guardian, financial guarantor, primary, active | Patient R/W | pat_patient_related_persons |
| Keluarga | Verified mother/baby linkage, birth data provenance | Separate patient R/W | relatedPatientId partial |
| Copilot | Scoped context, source, review, accepted draft | Encounter R/W | future, no autonomous write |
| Rawat inap/VK | Admission/bed, CPPT, monitoring, order, partograf, birth/discharge | Future phase | not assumed available |

Non-data UI requirements: route context validated by server, masked identifiers, stale response protection, conflict detection, accessible status, read-only final notes, scoped access. Map to API and security tests, not necessarily new tables. Rawat inap excluded from first delivery.
