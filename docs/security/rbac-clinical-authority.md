# rbac-clinical-authority.md

| Metadata | Nilai |
|---|---|
| Versi | 1.0 |
| Tanggal | 2026-12-08 |
| Baseline | cf666107db23de2c7ecae52ddf75996917450268 |
| Status | Draf teknis untuk penelaahan independen |
| Scope | Phase 2B.0.5, audit dan desain |
| Dokumen terkait | [Master blueprint](../security/RBAC-MASTER-BLUEPRINT.md) |
| Bukti | Snapshot Git baseline dan referensi lini dalam dokumen terkait |
| Persetujuan | Prinsip WP-05 disetujui menurut catatan pemilik |
| Batas | Pemeriksaan statis. Tidak ada pengujian TO-BE yang dijalankan. |

| Aksi | Otoritas dan state |
|---|---|
| Mulai encounter | Dokter aktif yang ditugaskan; assignment berasal dari keputusan server. Nursing dapat menulis pada konteks layanan melalui izin asesmen terpisah. |
| Baca riwayat | Care team dengan tujuan klinis sah. |
| Ubah SOAP, diagnosis dan prosedur | Dokter pemilik, encounter belum final, predicate state dan owner atomik. |
| Asesmen dan vital | Perawat aktif tertugaskan; simpan author sendiri, pertahankan practitioner encounter. |
| Final sign | Dokter pemilik aktif; simpan signer dan waktu serta snapshot yang telah diperiksa. |
| Addendum | Catatan append-only dengan author, alasan, timestamp, dan referensi versi signed; kebijakan pengganti yang belum ditentukan memakai deny. |
| Transfer | Susun handover eksplisit yang disahkan; owner baru hanya untuk kerja belum ditandatangani; riwayat author utuh. |
| Order/cancel resep | Prescriber aktif yang memiliki encounter atau delegasi klinis sah. State yang sudah dispensed memerlukan koreksi terpisah. |
| Penolakan dispensing | Farmasi memberi alasan dan status operasional, mempertahankan order klinis. |

Bukti pembanding `cln.service.ts:119,323,396` dan `pha.service.ts:368,476`. Otoritas administrasi tidak memberi grant klinis.

## WS-05 · Transisi dan atribusi TO-BE

| Aksi | Inisiator/izin | Scope | State | Approval/eligibility | Boundary | Audit | Uji |
|---|---|---|---|---|---|---|---|
| Practitioner assignment | REGISTRATION grant reg.registration.create or reg.appointment.create | UNIT + PRAC | Draft intake → BOOKED/REGISTERED | Active competent assignee; transfer after creation only via future delegated action | Lock intake and compare unit/state, preserve author | PRACTITIONER_ASSIGNED | T-EP-REG-01-P / T-EP-REG-01-N |
| Encounter create/update | DOCTOR cln.encounter.create/update or NURSE cln.assessment.record | UNIT, CARE and OWNER for doctor content | None → IN_PROGRESS or IN_PROGRESS → IN_PROGRESS | NURSING grant scoped to assessment, no owner transfer | CAS current owner and state, child write atomic | ENCOUNTER_WRITE | T-EP-CLN-04-P / T-EP-CLN-04-N, CLN-01 |
| Care-team history | DOCTOR/NURSE cln.history.read | CARE current purpose | Read only | Grant care membership; fail closed when assignment evidence absent | Consistent security snapshot for query and projection | CLINICAL_HISTORY_READ | T-EP-CLN-03-P / T-EP-CLN-03-N |
| Final sign | DOCTOR cln.encounter.sign | OWNER, active assignment | IN_PROGRESS → SIGNED | Completion checklist, signer attestation and configured eligibility | CAS revision and owner, durable audit same commit | ENCOUNTER_SIGN | T-EP-CLN-05-P / T-EP-CLN-05-N, CONC-01 |
| Addendum | DOCTOR cln.encounter.addendum | OWNER or separately delegated eligible clinician | SIGNED/AMENDED → AMENDED with append-only revision | Delegation denied until configured; record reason | Append child, preserve snapshot and original signer | ADDENDUM_CREATE | T-EP-CLN-06-P / T-EP-CLN-06-N |
| Prescription issue | DOCTOR pha.prescription.create | OWNER and eligible encounter | No Rx → ORDERED on IN_PROGRESS | Legitimate prescriber identity separate from administrator | Validate encounter/state, actor and medicine in tx | PRESCRIPTION_ORDER | T-EP-PHA-09-P / T-EP-PHA-09-N |
| Prescription cancellation | DOCTOR pha.prescription.cancel | PRESCRIBER + CARE | ORDERED/VERIFIED → CANCELLED | Delegation only under configured clinical rule; reason required | Lock Rx, compare state and prescriber | PRESCRIPTION_CANCEL | T-EP-PHA-12-P / T-EP-PHA-12-N |
| Dispensing rejection | PHARMACY pha.dispensing.reject candidate | LOC and verified dispensing assignment | Eligible pending work → rejected operational task; clinical Rx preserved | Reason and notification to care team | Atomic status/audit with no stock movement | DISPENSING_REJECT | PHA-01 / CLN-01 variations |
| Registration completion | REGISTRATION delegated reg.registration.complete candidate | UNIT via registration | IN_PROGRESS → COMPLETED | Clinical sign and configured administrative prerequisites; billing may remain pending | CAS registration and check encounter state after lock | REGISTRATION_COMPLETE | STATE-01 / CONC-01 variations |
| Queue transition | Assigned operator reg.queue.transition | UNIT with matching registration | WAITING→CALLED→IN_SERVICE→DONE, SKIPPED from eligible pre-final state | Skip reason and independent authorization if required by unit policy | CAS queue state, no registration completion | QUEUE_TRANSITION | T-EP-REG-08-P / T-EP-REG-08-N, STATE-01 |

Penolakan mengikuti 401/403/404/409 dan tidak mengubah child record, queue, registration, resep atau outbox. Clinical sign tidak memindahkan ownership dan tidak bergantung pada pembayaran. Finalisasi operasional dan dispensing rejection memerlukan aksi/kontrak baru. `reg.registration.complete` adalah izin kandidat, belum tersedia sebagai route. Eligibility delegasi, checklist dan exception unit memakai konfigurasi fail closed.
