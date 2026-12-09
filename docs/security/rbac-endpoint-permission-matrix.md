# rbac-endpoint-permission-matrix.md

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

Baca method, route, DTO, autentikasi dan role AS-IS melalui ID di [inventaris](rbac-endpoint-inventory.md). Role TO-BE di bawah adalah rancangan pemetaan teknis atas prinsip yang disetujui. A ADMIN, R REGISTRATION, D DOCTOR, N NURSE, P PHARMACY, C CASHIER, M MANAGEMENT, * principal sesi yang berlaku. Persetujuan pada baris khusus berasal dari kontrol delegasi, bukan role bawaan. Format skenario di [spesifikasi](../testing/phase-2b-security-test-specification.md).

| ID | Izin TO-BE | Role kandidat | Scope | Proyeksi | State / persetujuan | Audit | Uji positif/negatif | Fase |
|---|---|---|---|---|---|---|---|---|
| EP-BI-01 | bi.summary.read | M | AGGREGATE | FP-BI | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-BI-01-P / T-EP-BI-01-N | IV |
| EP-BI-02 | bi.visits.read | M | AGGREGATE | FP-BI | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-BI-02-P / T-EP-BI-02-N | IV |
| EP-BI-03 | bi.diagnosis.read | M | AGGREGATE | FP-BI | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-BI-03-P / T-EP-BI-03-N | IV |
| EP-BI-04 | bi.revenue.read | M | AGGREGATE | FP-BI | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-BI-04-P / T-EP-BI-04-N | IV |
| EP-BI-05 | bi.patient.read | M | AGGREGATE | FP-BI | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-BI-05-P / T-EP-BI-05-N | IV |
| EP-BI-06 | bi.performance.read | M | AGGREGATE | FP-BI | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-BI-06-P / T-EP-BI-06-N | IV |
| EP-BI-07 | bi.report.export | M | AGGREGATE | FP-BI | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-BI-07-P / T-EP-BI-07-N | IV |
| EP-BI-08 | bi.report.refresh | A | FACILITY | FP-BI | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-BI-08-P / T-EP-BI-08-N | IV |
| EP-BIL-01 | bil.invoice.list | C | ASSIGNED | FP-BIL | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-BIL-01-P / T-EP-BIL-01-N | III |
| EP-BIL-02 | bil.invoice.read | C | ASSIGNED | FP-BIL | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-BIL-02-P / T-EP-BIL-02-N | III |
| EP-BIL-03 | bil.invoice.generate | C | ASSIGNED | FP-BIL | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-BIL-03-P / T-EP-BIL-03-N | III |
| EP-BIL-04 | bil.invoice.issue | C | ASSIGNED | FP-BIL | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-BIL-04-P / T-EP-BIL-04-N | III |
| EP-BIL-05 | bil.payment.record | C | ASSIGNED | FP-BIL | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-BIL-05-P / T-EP-BIL-05-N | III |
| EP-BIL-06 | bil.invoice.void | C | ASSIGNED | FP-BIL | Delegasi void, alasan, belum ada pembayaran | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-BIL-06-P / T-EP-BIL-06-N | III |
| EP-BIL-07 | bil.summary.read | CM | UNIT/AGGREGATE | FP-BIL | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-BIL-07-P / T-EP-BIL-07-N | III |
| EP-CLN-01 | cln.encounter.list | DN | CARE_TEAM | FP-CLN | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-CLN-01-P / T-EP-CLN-01-N | II |
| EP-CLN-02 | cln.encounter.read | DN | CARE_TEAM | FP-CLN | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-CLN-02-P / T-EP-CLN-02-N | II |
| EP-CLN-03 | cln.history.read | DN | CARE_TEAM | FP-CLN | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-CLN-03-P / T-EP-CLN-03-N | II |
| EP-CLN-04 | cln.encounter.write | DN | ASSIGNED | FP-CLN | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-CLN-04-P / T-EP-CLN-04-N | II |
| EP-CLN-05 | cln.encounter.sign | D | ASSIGNED | FP-CLN | Draft milik praktisi aktif | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-CLN-05-P / T-EP-CLN-05-N | II |
| EP-CLN-06 | cln.encounter.addendum | D | ASSIGNED | FP-CLN | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-CLN-06-P / T-EP-CLN-06-N | II |
| EP-CORE-01 | — | — | — | FP-CORE | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-CORE-01-P / T-EP-CORE-01-N | I |
| EP-CORE-02 | — | — | — | FP-CORE | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-CORE-02-P / T-EP-CORE-02-N | I |
| EP-CORE-03 | core.session.refresh | * | SELF | FP-CORE | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-CORE-03-P / T-EP-CORE-03-N | I |
| EP-CORE-04 | core.session.logout | * | SELF | FP-CORE | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-CORE-04-P / T-EP-CORE-04-N | I |
| EP-CORE-05 | core.session.read | * | SELF | FP-CORE | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-CORE-05-P / T-EP-CORE-05-N | I |
| EP-CORE-06 | core.unit.read | * | FACILITY | FP-CORE | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-CORE-06-P / T-EP-CORE-06-N | I |
| EP-CORE-07 | core.unit.create | A | FACILITY | FP-CORE | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-CORE-07-P / T-EP-CORE-07-N | I |
| EP-CORE-08 | core.audit.read | A | FACILITY | FP-CORE | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-CORE-08-P / T-EP-CORE-08-N | I |
| EP-INT-BPJS-01 | int-bpjs.participant.read | R | UNIT/CARE_TEAM | FP-INT-BPJS | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-INT-BPJS-01-P / T-EP-INT-BPJS-01-N | IV |
| EP-INT-BPJS-02 | int-bpjs.participant.read | R | UNIT/CARE_TEAM | FP-INT-BPJS | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-INT-BPJS-02-P / T-EP-INT-BPJS-02-N | IV |
| EP-INT-BPJS-03 | int-bpjs.participant.read | R | UNIT/CARE_TEAM | FP-INT-BPJS | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-INT-BPJS-03-P / T-EP-INT-BPJS-03-N | IV |
| EP-INT-BPJS-04 | int-bpjs.referral.read | R | UNIT/CARE_TEAM | FP-INT-BPJS | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-INT-BPJS-04-P / T-EP-INT-BPJS-04-N | IV |
| EP-INT-BPJS-05 | int-bpjs.sep.list | R | UNIT/CARE_TEAM | FP-INT-BPJS | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-INT-BPJS-05-P / T-EP-INT-BPJS-05-N | IV |
| EP-INT-BPJS-06 | int-bpjs.sep.create | R | UNIT/CARE_TEAM | FP-INT-BPJS | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-INT-BPJS-06-P / T-EP-INT-BPJS-06-N | IV |
| EP-INT-BPJS-07 | int-bpjs.sep.cancel | R | UNIT/CARE_TEAM | FP-INT-BPJS | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-INT-BPJS-07-P / T-EP-INT-BPJS-07-N | IV |
| EP-INT-BPJS-08 | int-bpjs.sep.cancel | R | UNIT/CARE_TEAM | FP-INT-BPJS | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-INT-BPJS-08-P / T-EP-INT-BPJS-08-N | IV |
| EP-INT-BPJS-09 | int-bpjs.task.list | RDNP | UNIT/CARE_TEAM | FP-INT-BPJS | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-INT-BPJS-09-P / T-EP-INT-BPJS-09-N | IV |
| EP-INT-BPJS-10 | int-bpjs.task.record | RDNP | UNIT/CARE_TEAM | FP-INT-BPJS | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-INT-BPJS-10-P / T-EP-INT-BPJS-10-N | IV |
| EP-INT-BPJS-11 | int-bpjs.icare.read | D | UNIT/CARE_TEAM | FP-INT-BPJS | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-INT-BPJS-11-P / T-EP-INT-BPJS-11-N | IV |
| EP-INT-BPJS-12 | int-bpjs.icare.read | D | UNIT/CARE_TEAM | FP-INT-BPJS | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-INT-BPJS-12-P / T-EP-INT-BPJS-12-N | IV |
| EP-INT-BPJS-13 | int-bpjs.outbox.list | A | UNIT/CARE_TEAM | FP-INT-BPJS | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-INT-BPJS-13-P / T-EP-INT-BPJS-13-N | IV |
| EP-INT-BPJS-14 | int-bpjs.outbox.retry | A | UNIT/CARE_TEAM | FP-INT-BPJS | Delegasi retry, event eligible, tanpa dispatch inline | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-INT-BPJS-14-P / T-EP-INT-BPJS-14-N | IV |
| EP-INT-BPJS-15 | int-bpjs.log.read | A | FACILITY | FP-INT-BPJS | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-INT-BPJS-15-P / T-EP-INT-BPJS-15-N | IV |
| EP-INT-SS-01 | int-ss.sync.list | A | FACILITY | FP-INT-SS | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-INT-SS-01-P / T-EP-INT-SS-01-N | IV |
| EP-INT-SS-02 | int-ss.patient.resolve | RD | UNIT/CARE_TEAM | FP-INT-SS | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-INT-SS-02-P / T-EP-INT-SS-02-N | IV |
| EP-INT-SS-03 | int-ss.patient.enqueue | RD | UNIT/CARE_TEAM | FP-INT-SS | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-INT-SS-03-P / T-EP-INT-SS-03-N | IV |
| EP-INT-SS-04 | int-ss.encounter.enqueue | D | UNIT/CARE_TEAM | FP-INT-SS | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-INT-SS-04-P / T-EP-INT-SS-04-N | IV |
| EP-INT-SS-05 | int-ss.encounter.enqueue | D | UNIT/CARE_TEAM | FP-INT-SS | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-INT-SS-05-P / T-EP-INT-SS-05-N | IV |
| EP-INT-SS-06 | int-ss.medication.enqueue | P | UNIT/CARE_TEAM | FP-INT-SS | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-INT-SS-06-P / T-EP-INT-SS-06-N | IV |
| EP-INT-SS-07 | int-ss.mapping.list | A | FACILITY | FP-INT-SS | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-INT-SS-07-P / T-EP-INT-SS-07-N | IV |
| EP-INT-SS-08 | int-ss.outbox.list | A | UNIT/CARE_TEAM | FP-INT-SS | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-INT-SS-08-P / T-EP-INT-SS-08-N | IV |
| EP-INT-SS-09 | int-ss.outbox.retry | A | UNIT/CARE_TEAM | FP-INT-SS | Delegasi retry, event eligible, tanpa dispatch inline | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-INT-SS-09-P / T-EP-INT-SS-09-N | IV |
| EP-PAT-01 | pat.patient.create | R | CARE_TEAM/UNIT/ASSIGNED | FP-PAT | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-PAT-01-P / T-EP-PAT-01-N | II |
| EP-PAT-02 | pat.patient.search | RDNPC | CARE_TEAM/UNIT/ASSIGNED | FP-PAT | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-PAT-02-P / T-EP-PAT-02-N | II |
| EP-PAT-03 | pat.patient.read | RDNPC | CARE_TEAM/UNIT/ASSIGNED | FP-PAT | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-PAT-03-P / T-EP-PAT-03-N | II |
| EP-PAT-04 | pat.patient.update | R | CARE_TEAM/UNIT/ASSIGNED | FP-PAT | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-PAT-04-P / T-EP-PAT-04-N | II |
| EP-PHA-01 | pha.medicine.list | DNPC | FACILITY | FP-PHA | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-PHA-01-P / T-EP-PHA-01-N | III |
| EP-PHA-02 | pha.medicine.create | P | FACILITY | FP-PHA | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-PHA-02-P / T-EP-PHA-02-N | III |
| EP-PHA-03 | pha.medicine.update | P | FACILITY | FP-PHA | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-PHA-03-P / T-EP-PHA-03-N | III |
| EP-PHA-04 | pha.stock.receive | P | ASSIGNED | FP-PHA | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-PHA-04-P / T-EP-PHA-04-N | III |
| EP-PHA-05 | pha.stock.receive | P | ASSIGNED | FP-PHA | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-PHA-05-P / T-EP-PHA-05-N | III |
| EP-PHA-06 | pha.stock.adjust | P | ASSIGNED | FP-PHA | Approval terpisah bila berisiko tinggi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-PHA-06-P / T-EP-PHA-06-N | III |
| EP-PHA-07 | pha.prescription.list | DNP | ASSIGNED | FP-PHA | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-PHA-07-P / T-EP-PHA-07-N | III |
| EP-PHA-08 | pha.prescription.read | DNP | ASSIGNED | FP-PHA | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-PHA-08-P / T-EP-PHA-08-N | III |
| EP-PHA-09 | pha.prescription.create | D | ASSIGNED | FP-PHA | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-PHA-09-P / T-EP-PHA-09-N | III |
| EP-PHA-10 | pha.prescription.verify | P | ASSIGNED | FP-PHA | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-PHA-10-P / T-EP-PHA-10-N | III |
| EP-PHA-11 | pha.prescription.dispense | P | ASSIGNED | FP-PHA | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-PHA-11-P / T-EP-PHA-11-N | III |
| EP-PHA-12 | pha.prescription.cancel | D | ASSIGNED | FP-PHA | Pemilik klinis, sebelum dispense | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-PHA-12-P / T-EP-PHA-12-N | III |
| EP-PHA-13 | pha.stock.list | P | ASSIGNED | FP-PHA | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-PHA-13-P / T-EP-PHA-13-N | III |
| EP-REG-01 | reg.appointment.create | R | UNIT/ASSIGNED | FP-REG | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-REG-01-P / T-EP-REG-01-N | II |
| EP-REG-02 | reg.appointment.list | RDN | UNIT/ASSIGNED | FP-REG | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-REG-02-P / T-EP-REG-02-N | II |
| EP-REG-03 | reg.appointment.checkin | R | UNIT/ASSIGNED | FP-REG | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-REG-03-P / T-EP-REG-03-N | II |
| EP-REG-04 | reg.registration.create | R | UNIT/ASSIGNED | FP-REG | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-REG-04-P / T-EP-REG-04-N | II |
| EP-REG-05 | reg.registration.list | RDNPC | UNIT/ASSIGNED | FP-REG | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-REG-05-P / T-EP-REG-05-N | II |
| EP-REG-06 | reg.registration.cancel | R | UNIT/ASSIGNED | FP-REG | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-REG-06-P / T-EP-REG-06-N | II |
| EP-REG-07 | reg.queue.list | RDN | UNIT/ASSIGNED | FP-REG | Filter scope sebelum proyeksi | Akses sensitif atau ekspor | T-EP-REG-07-P / T-EP-REG-07-N | II |
| EP-REG-08 | reg.queue.transition | RDN | UNIT/ASSIGNED | FP-REG | Cek transisi domain dalam transaksi | Atribusi dan hasil; audit transaksi bila mutasi | T-EP-REG-08-P / T-EP-REG-08-N | II |

AS-IS scope/proyeksi per keluarga di [audit service](rbac-domain-service-audit.md) dan [proyeksi](rbac-field-access-policy.md). Otorisasi granular untuk create dan update klinis harus dibedakan di dalam handler upsert dengan `cln.encounter.create`, `cln.encounter.update` dan `cln.assessment.record`; izin pada tabel adalah gerbang keluarga dan tidak memberi otorisasi mutasi sendiri.

## Kontrak respons dan scope per handler · Phase 2B.0.6

Kontrak di bawah ditulis sebagai TO-BE. Nama wire field baru merupakan usulan kompatibilitas yang perlu versioning. Semua mutasi mencatat actor server, action, resource ID, outcome, scope, timestamp dan correlation ID; alasan bebas diganti kategori terkontrol di metadata audit. Semua perbandingan ID, state dan approval pada mutasi dinilai lagi dalam transaksi. Filter sebelum pagination dan proyeksi.

- UNIT: `obj.polyclinicId ∈ activeUnitGrant(sub, permission, now)`; untuk child, join registration dan validasi unit child identik. FACILITY diambil dari grant server, membutuhkan pemetaan eksplisit sebelum deployment multi-facility.
- CARE: `exists membership(sub, patient, episode, permission, now)`; pada baseline gunakan assignment praktisi melalui registration/encounter hanya jika tepat, tanpa membuat inferensi relasi care team yang belum dimodelkan.
- PAT-SCOPE: untuk intake, marker intake terverifikasi dalam UNIT; untuk klinis CARE; untuk pharmacy/billing relasi prescription/invoice tertugaskan. Jangan gunakan filter user untuk memperluas scope. Nama dan tanggal lahir hanya bila tujuan aksi memerlukan.
- LOC: `batch.locationId ∈ activePharmacyAssignment(sub, permission, now)`, resep mengikuti penugasan dispensing lokasi. Memerlukan dukungan schema lokasi.
- BILL: join invoice→registration dan UNIT dengan grant billing; payment→invoice. INVOICE hanya id,invoiceNumber,status,totalAmount,paidAmount,remainingAmount dan item{description,qty,unitPrice,totalAmount} untuk operasi kasir; management memakai agregat.
- BPJS-CTX: UNIT melalui registration atau intake. Verifikasi patient identity untuk kartu/NIK pada server; grant ICARE memakai CARE. SEP, antrean dan referral tidak memberi akses mandiri melalui identifier eksternal.
- REF/OUT: resolve type + local ID ke patient/encounter/prescription yang scoped; event target harus cocok dengan modul. Metadata tanpa relasi yang dapat dipercaya hanya untuk delegasi operasional terpisah dan receipt teredaksi.
- AGG: basis data melalui fasilitas/dimensi yang diberikan. Terapkan suppression dan filter rilis di seluruh output. CLN-DETAIL dibatasi id,status,registrationId, catatan SOAP, diagnosis, tindakan, TTV dan addendum yang relevan untuk role dan tujuan; gunakan DTO nested allowlist. RX dibatasi id,prescriptionNumber,status dan items{medicineId,quantity,dosage,frequency} yang diperlukan; tanpa harga beli atau identitas pemerintah.

| ID | Kontrak objek, field, aksi |
|---|---|
| EP-BI-01 | AGG; period,kpis |
| EP-BI-02 | AGG; unit,visitCount |
| EP-BI-03 | AGG; diagnosisCode,count |
| EP-BI-04 | AGG; category/paymentMethod,total |
| EP-BI-05 | AGG; cohort,count |
| EP-BI-06 | AGG; metric,count |
| EP-BI-07 | AGG + grant export; dataset columns yang sama, CSV netralisasi formula |
| EP-BI-08 | fasilitas grant; mode/status; audit request |
| EP-BIL-01 | BILL; INVOICE |
| EP-BIL-02 | BILL dan id = path; INVOICE |
| EP-BIL-03 | BILL lewat registrationId dan satu invoice non-void; INVOICE; harga server, reconcile lock |
| EP-BIL-04 | BILL dan id = path; INVOICE; state draft eligible dan idempotent |
| EP-BIL-05 | BILL dan id = path; id,receiptNumber,amount,paidAt; issued dapat dibayar; lock dan idempotency |
| EP-BIL-06 | BILL dan id = path; id,status; issued/draft tanpa pembayaran, grant void dan reason code |
| EP-BIL-07 | CASHIER scoped unit atau MANAGEMENT protected aggregate; tanggal,total tagihan,total bayar,counts yang lolos suppression |
| EP-CLN-01 | CARE via registration; id,encounterNumber,status,registrationId |
| EP-CLN-02 | CARE dan registrationId = path; CLN-DETAIL |
| EP-CLN-03 | CARE dengan episode sah pasien path; CLN-DETAIL sesuai segmen klinis |
| EP-CLN-04 | CARE dan owner/assignment aktif dalam transaksi; CLN-DETAIL; create/update/assessment dicek tersendiri |
| EP-CLN-05 | owner aktif, id = path, IN_PROGRESS dan versi cocok; id,status,signedAt; satu signer |
| EP-CLN-06 | owner atau delegasi klinis aktif, rekam final; id,status; append-only, simpan author dan waktu |
| EP-CORE-01 | —; status layanan; tanpa detail infrastruktur |
| EP-CORE-02 | username aktif dan throttle; accessToken,expiresIn,user{id,username,fullName,roleCode,roleName,isDummy}; no-store |
| EP-CORE-03 | session.id dari refresh hash aktif, expiry > now, user aktif; kontrak login; rotasi atomik |
| EP-CORE-04 | session milik cookie; 204/empty; revoke atomik, hapus cookie |
| EP-CORE-05 | id = sub; id,username,fullName,role{code,name},isActive; snapshot grant/version opak saat tersedia |
| EP-CORE-06 | unit aktif dan fasilitas grant; id,code,name,unitType,isActive |
| EP-CORE-07 | fasilitas grant; id,code,name,unitType,isActive; kode unik |
| EP-CORE-08 | audit fasilitas/modul yang didelegasi; id,moduleCode,action,entityType,createdAt,actor{id}; metadata dan IP memerlukan proyeksi investigasi |
| EP-INT-BPJS-01 | BPJS-CTX; eligibility,maskedCard,receipt |
| EP-INT-BPJS-02 | BPJS-CTX; eligibility,maskedCard,receipt |
| EP-INT-BPJS-03 | BPJS-CTX; eligibility,maskedCard,receipt |
| EP-INT-BPJS-04 | BPJS-CTX; referralStatus,maskedReference,receipt |
| EP-INT-BPJS-05 | BPJS-CTX via registration; id,status,sepDate,maskedReference |
| EP-INT-BPJS-06 | BPJS-CTX registration/patient/card match; id,status,sepDate,maskedReference; create audit |
| EP-INT-BPJS-07 | BPJS-CTX dan id = path; id,status; active/revocable, grant cancel |
| EP-INT-BPJS-08 | BPJS-CTX dan id = path; id,status; active/revocable, grant cancel |
| EP-INT-BPJS-09 | BPJS-CTX melalui registration scope; registrationId,taskId,status |
| EP-INT-BPJS-10 | BPJS-CTX dan task eligible untuk state; registrationId,taskId,status; audit/requeue |
| EP-INT-BPJS-11 | CARE via verified patient; eligibility,receipt |
| EP-INT-BPJS-12 | CARE via verified patient; eligibility,receipt |
| EP-INT-BPJS-13 | OUT target BPJS; id,eventType,status,retryCount,createdAt |
| EP-INT-BPJS-14 | OUT target BPJS dan id = path; id,status,retryCount; eligible→PENDING, CAS |
| EP-INT-BPJS-15 | fasilitas dan grant diagnostik BPJS; id,serviceType,status,createdAt |
| EP-INT-SS-01 | OUT/REF scope; id,resourceType,status,createdAt |
| EP-INT-SS-02 | REF dari pasien terverifikasi; id,status,receipt; tanpa IHS penuh |
| EP-INT-SS-03 | REF patient id = path; id,status,receipt |
| EP-INT-SS-04 | REF lewat encounter signed yang terlihat; id,status,receipt |
| EP-INT-SS-05 | REF lewat encounter signed yang terlihat; id,status,receipt |
| EP-INT-SS-06 | REF lewat prescription/dispensing yang terlihat; id,status,receipt |
| EP-INT-SS-07 | REF dari localResourceType,localResourceId; id,resourceType,status,syncedAt |
| EP-INT-SS-08 | OUT target SATUSEHAT; id,eventType,status,retryCount,createdAt |
| EP-INT-SS-09 | OUT target SATUSEHAT dan id=path; id,status,retryCount; eligible→PENDING, CAS |
| EP-PAT-01 | intake unit aktif; id,mrn,fullName,birthDate; audit create |
| EP-PAT-02 | PAT-SCOPE; id,mrn,fullName; alias identitas teredaksi bila grant tujuan tersedia |
| EP-PAT-03 | PAT-SCOPE dan id = path; id,mrn,fullName,birthDate; identitas sesuai tujuan |
| EP-PAT-04 | PAT-SCOPE intake dan id = path; id,mrn,fullName,birthDate; audit field names |
| EP-PHA-01 | fasilitas dan medicine aktif; id,code,name,unit,sellingPrice bila dibutuhkan |
| EP-PHA-02 | fasilitas dan kode unik; id,code,name,isActive; audit create |
| EP-PHA-03 | fasilitas dan id = path; id,code,name,isActive; audit field names |
| EP-PHA-04 | LOC dan medicine aktif; id,batchNumber,remainingQty,expiredDate; lock medicine/batch |
| EP-PHA-05 | LOC dan medicine aktif; id,batchNumber,remainingQty,expiredDate; lock medicine/batch |
| EP-PHA-06 | LOC dan batch medicine cocok; id,batchNumber,remainingQty; approval berbasis risk/version |
| EP-PHA-07 | CARE atau LOC via penugasan dispensing; RX |
| EP-PHA-08 | CARE atau LOC dan id = path; RX |
| EP-PHA-09 | dokter owner encounter aktif, medicine aktif; RX; ORDERED |
| EP-PHA-10 | LOC dan id = path; RX; ORDERED→VERIFIED |
| EP-PHA-11 | LOC dan id = path; RX; VERIFIED→DISPENSED, FEFO atomik |
| EP-PHA-12 | dokter owner/prescriber yang sah dan id = path; id,status; pre-dispense saja |
| EP-PHA-13 | LOC pada medicine/batch; id,quantityChange,createdAt; tanpa patient link |
| EP-REG-01 | UNIT, pasien aktif dan praktisi eligible; id,appointmentCode,scheduledDate,status,polyclinicId; BOOKED |
| EP-REG-02 | UNIT; id,appointmentCode,scheduledDate,status,polyclinicId |
| EP-REG-03 | UNIT, appointment BOOKED dan match patient/poli/praktisi; id,registrationNumber,status; CAS CHECKED_IN |
| EP-REG-04 | UNIT dan pasien/praktisi cocok; id,registrationNumber,status; override grant dan audit reason code |
| EP-REG-05 | UNIT atau ASSIGNED pharmacy/billing melalui encounter/invoice; id,registrationNumber,registrationDate,polyclinicId,status |
| EP-REG-06 | UNIT dan id = path; id,registrationNumber,status; REGISTERED/IN_PROGRESS ke CANCELLED bila aturan state sah |
| EP-REG-07 | UNIT via registration; id,displayNumber,status,polyclinicId |
| EP-REG-08 | UNIT via registration; id,displayNumber,status; CAS sesuai FSM queue, tanpa completion registration |

Bukti route efektif di [inventaris](rbac-endpoint-inventory.md). Seluruh 83 route metadata mewarisi kebijakan dari 78 handler, termasuk alias array. Kontrak role/izin, state dan projection yang bergantung pada BP-01–07 harus fail closed sebelum konfigurasinya ditetapkan.

## WS-04 · Register route efektif, objek dan proyeksi

Predicate di tabel adalah kontrak konseptual. AND lebih kuat dari OR. Semua hasil di-filter dengan grant permission yang terdaftar sebelum pencarian objek. Jika grant sah tetapi objek tidak terlihat, hasil detail dan mutation lookup adalah 404 generik; list kosong/terfilter. 401 untuk sesi tidak sah, 403 untuk izin aksi tidak tersedia, 400 untuk input invalid, 409 untuk konflik state setelah otorisasi. Jangan echo nilai request, payload upstream, detail storage, stack atau identitas sensitif. Set field pada tabel adalah proyeksi maksimum; field yang tidak disebut dilarang. MaskedReference dan maskedCard tidak berisi identifier penuh. Cek key set respons bersarang secara eksplisit.

UNIT, CARE, LOC, BILL, REF/OUT, AGG mengikuti definisi sebelumnya. INTAKE memerlukan grant unit dan relasi intake server yang aktif. PRAC memerlukan praktisi aktif, kompeten dan penugasan pada unit terkait. OWNER memerlukan practitionerId=sub, grant klinis dan assignment aktif. PRESCRIBER memakai prescriberId sah atau delegasi klinis yang dikonfigurasi serta scope encounter. CTX memakai registration atau intake sah dan validasi identitas server. FAC memerlukan grant fasilitas, termasuk konfigurasi pemetaan untuk data yang belum memiliki facility FK. Denominator 83 route; proyeksi detail, list dan export memakai aturan yang sama pada subjek yang sama. Alias tidak menambah grant. Approval dinilai kembali ketika commit. Field selain daftar maksimum ditahan; retention atau masking tambahan dapat menurunkan akses.

| Route efektif | ID | Permission | Predicate | Proyeksi dan state/approval |
|---|---|---|---|---|
| GET /api/v1/bi/executive-summary | EP-BI-01 | bi.summary.read | AGG(approved dataset/dimensions/year range) | AGG; period,kpis |
| GET /api/v1/bi/dashboard/summary | EP-BI-01 | bi.summary.read | AGG(approved dataset/dimensions/year range) | AGG; period,kpis |
| GET /api/v1/bi/visits/by-polyclinic | EP-BI-02 | bi.visits.read | AGG(approved dataset/dimensions/year range) | AGG; unit,visitCount |
| GET /api/v1/bi/diagnoses/top | EP-BI-03 | bi.diagnosis.read | AGG(approved dataset/dimensions/year range) | AGG; diagnosisCode,count |
| GET /api/v1/bi/revenue/breakdown | EP-BI-04 | bi.revenue.read | AGG(approved dataset/dimensions/year range) | AGG; category/paymentMethod,total |
| GET /api/v1/bi/revenue | EP-BI-04 | bi.revenue.read | AGG(approved dataset/dimensions/year range) | AGG; category/paymentMethod,total |
| GET /api/v1/bi/patients/analytics | EP-BI-05 | bi.patient.read | AGG(approved dataset/dimensions/year range) | AGG; cohort,count |
| GET /api/v1/bi/performance | EP-BI-06 | bi.performance.read | AGG(approved dataset/dimensions/year range) | AGG; metric,count |
| GET /api/v1/bi/export/csv | EP-BI-07 | bi.report.export | AGG(approved dataset/dimensions/year range) | AGG + grant export; dataset columns yang sama, CSV netralisasi formula |
| POST /api/v1/bi/refresh | EP-BI-08 | bi.report.refresh | FAC(report config) | fasilitas grant; mode/status; audit request |
| GET /api/v1/bil/invoices | EP-BIL-01 | bil.invoice.list | BILL(invoice.registration) | BILL; INVOICE |
| GET /api/v1/bil/invoices/:id | EP-BIL-02 | bil.invoice.read | BILL(invoice.registration) AND invoice.id=:id | BILL dan id = path; INVOICE |
| POST /api/v1/bil/invoices/generate | EP-BIL-03 | bil.invoice.generate | BILL(registration) AND registration.id=request.registrationId | BILL lewat registrationId dan satu invoice non-void; INVOICE; harga server, reconcile lock |
| POST /api/v1/bil/invoices/:id/issue | EP-BIL-04 | bil.invoice.issue | BILL(invoice.registration) AND invoice.id=:id | BILL dan id = path; INVOICE; state draft eligible dan idempotent |
| POST /api/v1/bil/invoices/:id/payments | EP-BIL-05 | bil.payment.record | BILL(invoice.registration) AND invoice.id=:id | BILL dan id = path; id,receiptNumber,amount,paidAt; issued dapat dibayar; lock dan idempotency |
| POST /api/v1/bil/invoices/:id/void | EP-BIL-06 | bil.invoice.void | BILL(invoice.registration) AND invoice.id=:id | BILL dan id = path; id,status; issued/draft tanpa pembayaran, grant void dan reason code |
| GET /api/v1/bil/summary/daily | EP-BIL-07 | bil.summary.read | BILL aggregates OR management AGG | CASHIER scoped unit atau MANAGEMENT protected aggregate; tanggal,total tagihan,total bayar,counts yang lolos suppression |
| GET /api/v1/cln/encounters | EP-CLN-01 | cln.encounter.list | CARE(encounter.registration.patientId) | CARE via registration; id,encounterNumber,status,registrationId |
| GET /api/v1/cln/encounters/by-registration/:registrationId | EP-CLN-02 | cln.encounter.read | CARE(registration.patientId) AND encounter.registrationId=:registrationId | CARE dan registrationId = path; CLN-DETAIL |
| GET /api/v1/cln/patients/:patientId/history | EP-CLN-03 | cln.history.read | CARE(:patientId) AND encounter.registration.patientId=:patientId | CARE dengan episode sah pasien path; CLN-DETAIL sesuai segmen klinis |
| POST /api/v1/cln/encounters | EP-CLN-04 | cln.encounter.write | REG scope AND assigned owner or nursing grant | CARE dan owner/assignment aktif dalam transaksi; CLN-DETAIL; create/update/assessment dicek tersendiri |
| POST /api/v1/cln/encounters/:id/sign | EP-CLN-05 | cln.encounter.sign | OWNER(encounter,sub) AND encounter.id=:id | owner aktif, id = path, IN_PROGRESS dan versi cocok; id,status,signedAt; satu signer |
| POST /api/v1/cln/encounters/:id/addendums | EP-CLN-06 | cln.encounter.addendum | OWNER or configured delegate AND encounter.id=:id | owner atau delegasi klinis aktif, rekam final; id,status; append-only, simpan author dan waktu |
| GET /api/v1/core/health | EP-CORE-01 | NOT APPLICABLE · public | N/A public | —; status layanan; tanpa detail infrastruktur |
| POST /api/v1/core/auth/login | EP-CORE-02 | NOT APPLICABLE · public | N/A credentials | username aktif dan throttle; accessToken,expiresIn,user{id,username,fullName,roleCode,roleName,isDummy}; no-store |
| POST /api/v1/core/auth/refresh | EP-CORE-03 | core.session.refresh | SELF by verified refresh credential | session.id dari refresh hash aktif, expiry > now, user aktif; kontrak login; rotasi atomik |
| POST /api/v1/core/auth/logout | EP-CORE-04 | core.session.logout | SELF revocation proof | session milik cookie; 204/empty; revoke atomik, hapus cookie |
| GET /api/v1/core/auth/me | EP-CORE-05 | core.session.read | SELF id=sub | id = sub; id,username,fullName,role{code,name},isActive; snapshot grant/version opak saat tersedia |
| GET /api/v1/core/units | EP-CORE-06 | core.unit.read | FAC(id) | unit aktif dan fasilitas grant; id,code,name,unitType,isActive |
| POST /api/v1/core/units | EP-CORE-07 | core.unit.create | FAC(create unit) | fasilitas grant; id,code,name,unitType,isActive; kode unik |
| GET /api/v1/core/audit-logs | EP-CORE-08 | core.audit.read | FAC(audit scope + investigation grant) | audit fasilitas/modul yang didelegasi; id,moduleCode,action,entityType,createdAt,actor{id}; metadata dan IP memerlukan proyeksi investigasi |
| GET /api/v1/int-bpjs/participants | EP-INT-BPJS-01 | int-bpjs.participant.read | CTX(verified identity) | BPJS-CTX; eligibility,maskedCard,receipt |
| GET /api/v1/int-bpjs/vclaim/peserta/nokartu | EP-INT-BPJS-02 | int-bpjs.participant.read | CTX(verified card) | BPJS-CTX; eligibility,maskedCard,receipt |
| GET /api/v1/int-bpjs/vclaim/peserta/nik | EP-INT-BPJS-03 | int-bpjs.participant.read | CTX(verified NIK) | BPJS-CTX; eligibility,maskedCard,receipt |
| GET /api/v1/int-bpjs/referrals | EP-INT-BPJS-04 | int-bpjs.referral.read | CTX(verified referral) | BPJS-CTX; referralStatus,maskedReference,receipt |
| GET /api/v1/int-bpjs/vclaim/sep | EP-INT-BPJS-05 | int-bpjs.sep.list | CTX(sep.registration) | BPJS-CTX via registration; id,status,sepDate,maskedReference |
| POST /api/v1/int-bpjs/seps | EP-INT-BPJS-06 | int-bpjs.sep.create | CTX(registration) + match patient/card | BPJS-CTX registration/patient/card match; id,status,sepDate,maskedReference; create audit |
| POST /api/v1/int-bpjs/vclaim/sep | EP-INT-BPJS-06 | int-bpjs.sep.create | CTX(registration) + match patient/card | BPJS-CTX registration/patient/card match; id,status,sepDate,maskedReference; create audit |
| DELETE /api/v1/int-bpjs/seps/:sepId | EP-INT-BPJS-07 | int-bpjs.sep.cancel | CTX(sep.registration) AND sep.id=:sepId | BPJS-CTX dan id = path; id,status; active/revocable, grant cancel |
| DELETE /api/v1/int-bpjs/vclaim/sep/:id | EP-INT-BPJS-08 | int-bpjs.sep.cancel | CTX(sep.registration) AND sep.id=:id | BPJS-CTX dan id = path; id,status; active/revocable, grant cancel |
| GET /api/v1/int-bpjs/antrean/tasks | EP-INT-BPJS-09 | int-bpjs.task.list | CTX(task.registration) | BPJS-CTX melalui registration scope; registrationId,taskId,status |
| POST /api/v1/int-bpjs/antrean/task | EP-INT-BPJS-10 | int-bpjs.task.record | CTX(task.registration) + task eligibility | BPJS-CTX dan task eligible untuk state; registrationId,taskId,status; audit/requeue |
| GET /api/v1/int-bpjs/icare | EP-INT-BPJS-11 | int-bpjs.icare.read | CARE(verified patient) | CARE via verified patient; eligibility,receipt |
| POST /api/v1/int-bpjs/icare/validate | EP-INT-BPJS-12 | int-bpjs.icare.read | CARE(verified patient) | CARE via verified patient; eligibility,receipt |
| GET /api/v1/int-bpjs/outbox | EP-INT-BPJS-13 | int-bpjs.outbox.list | OUT(BPJS) | OUT target BPJS; id,eventType,status,retryCount,createdAt |
| POST /api/v1/int-bpjs/outbox/:id/retry | EP-INT-BPJS-14 | int-bpjs.outbox.retry | OUT(BPJS) AND event.id=:id | OUT target BPJS dan id = path; id,status,retryCount; eligible→PENDING, CAS |
| GET /api/v1/int-bpjs/logs | EP-INT-BPJS-15 | int-bpjs.log.read | FAC(log) AND target=BPJS AND diagnostic grant | fasilitas dan grant diagnostik BPJS; id,serviceType,status,createdAt |
| GET /api/v1/int-ss/syncs | EP-INT-SS-01 | int-ss.sync.list | REF(mapping) OR OUT(SATUSEHAT) | OUT/REF scope; id,resourceType,status,createdAt |
| POST /api/v1/int-ss/patient/resolve-ihs | EP-INT-SS-02 | int-ss.patient.resolve | REF(patient identity) | REF dari pasien terverifikasi; id,status,receipt; tanpa IHS penuh |
| POST /api/v1/int-ss/patients/:patientId/sync | EP-INT-SS-03 | int-ss.patient.enqueue | REF(patient) AND patient.id=:patientId | REF patient id = path; id,status,receipt |
| POST /api/v1/int-ss/encounter/sync | EP-INT-SS-04 | int-ss.encounter.enqueue | REF(encounter) AND encounter.id=request.encounterId | REF lewat encounter signed yang terlihat; id,status,receipt |
| POST /api/v1/int-ss/encounters/:encounterId/enqueue | EP-INT-SS-05 | int-ss.encounter.enqueue | REF(encounter) AND encounter.id=:encounterId | REF lewat encounter signed yang terlihat; id,status,receipt |
| POST /api/v1/int-ss/medication/sync | EP-INT-SS-06 | int-ss.medication.enqueue | REF(rx) AND rx matches dispensing | REF lewat prescription/dispensing yang terlihat; id,status,receipt |
| GET /api/v1/int-ss/mappings | EP-INT-SS-07 | int-ss.mapping.list | REF(mapping.localResourceType, mapping.localResourceId) | REF dari localResourceType,localResourceId; id,resourceType,status,syncedAt |
| GET /api/v1/int-ss/outbox | EP-INT-SS-08 | int-ss.outbox.list | OUT(SATUSEHAT) | OUT target SATUSEHAT; id,eventType,status,retryCount,createdAt |
| POST /api/v1/int-ss/outbox/:id/retry | EP-INT-SS-09 | int-ss.outbox.retry | OUT(SATUSEHAT) AND event.id=:id | OUT target SATUSEHAT dan id=path; id,status,retryCount; eligible→PENDING, CAS |
| POST /api/v1/pat/patients | EP-PAT-01 | pat.patient.create | INTAKE(unit, prospective patient) | intake unit aktif; id,mrn,fullName,birthDate; audit create |
| GET /api/v1/pat/patients | EP-PAT-02 | pat.patient.search | PAT(patient) | PAT-SCOPE; id,mrn,fullName; alias identitas teredaksi bila grant tujuan tersedia |
| GET /api/v1/pat/patients/:id | EP-PAT-03 | pat.patient.read | PAT(patient) AND patient.id=:id | PAT-SCOPE dan id = path; id,mrn,fullName,birthDate; identitas sesuai tujuan |
| PATCH /api/v1/pat/patients/:id | EP-PAT-04 | pat.patient.update | INTAKE(unit, patient) AND patient.id=:id | PAT-SCOPE intake dan id = path; id,mrn,fullName,birthDate; audit field names |
| GET /api/v1/pha/medicines | EP-PHA-01 | pha.medicine.list | FAC(medicine) | fasilitas dan medicine aktif; id,code,name,unit,sellingPrice bila dibutuhkan |
| GET /api/v1/pha/items | EP-PHA-01 | pha.medicine.list | FAC(medicine) | fasilitas dan medicine aktif; id,code,name,unit,sellingPrice bila dibutuhkan |
| POST /api/v1/pha/medicines | EP-PHA-02 | pha.medicine.create | FAC(prospective medicine) | fasilitas dan kode unik; id,code,name,isActive; audit create |
| POST /api/v1/pha/items | EP-PHA-02 | pha.medicine.create | FAC(prospective medicine) | fasilitas dan kode unik; id,code,name,isActive; audit create |
| PATCH /api/v1/pha/items/:id | EP-PHA-03 | pha.medicine.update | FAC(medicine) AND medicine.id=:id | fasilitas dan id = path; id,code,name,isActive; audit field names |
| POST /api/v1/pha/medicines/:id/receive-stock | EP-PHA-04 | pha.stock.receive | LOC(batch) AND batch.medicineId=:id | LOC dan medicine aktif; id,batchNumber,remainingQty,expiredDate; lock medicine/batch |
| POST /api/v1/pha/batches/stock-in | EP-PHA-05 | pha.stock.receive | LOC(batch) AND batch.medicineId=request.medicineId | LOC dan medicine aktif; id,batchNumber,remainingQty,expiredDate; lock medicine/batch |
| POST /api/v1/pha/batches/adjust | EP-PHA-06 | pha.stock.adjust | LOC(batch) AND batch.medicineId=request.medicineId | LOC dan batch medicine cocok; id,batchNumber,remainingQty; approval berbasis risk/version |
| GET /api/v1/pha/prescriptions | EP-PHA-07 | pha.prescription.list | CARE(rx.patientId) OR LOC(rx) | CARE atau LOC via penugasan dispensing; RX |
| GET /api/v1/pha/prescriptions/:id | EP-PHA-08 | pha.prescription.read | (CARE(rx.patientId) OR LOC(rx)) AND rx.id=:id | CARE atau LOC dan id = path; RX |
| POST /api/v1/pha/prescriptions | EP-PHA-09 | pha.prescription.create | OWNER(encounter,sub) AND encounter.id=request.encounterId | dokter owner encounter aktif, medicine aktif; RX; ORDERED |
| POST /api/v1/pha/prescriptions/:id/verify | EP-PHA-10 | pha.prescription.verify | LOC(rx) AND rx.id=:id | LOC dan id = path; RX; ORDERED→VERIFIED |
| POST /api/v1/pha/prescriptions/:id/dispense | EP-PHA-11 | pha.prescription.dispense | LOC(rx) AND rx.id=:id | LOC dan id = path; RX; VERIFIED→DISPENSED, FEFO atomik |
| POST /api/v1/pha/prescriptions/:id/cancel | EP-PHA-12 | pha.prescription.cancel | PRESCRIBER(rx,sub) AND rx.id=:id | dokter owner/prescriber yang sah dan id = path; id,status; pre-dispense saja |
| GET /api/v1/pha/stock-movements | EP-PHA-13 | pha.stock.list | LOC(movement.batch) AND movement.medicineId=movement.batch.medicineId | LOC pada medicine/batch; id,quantityChange,createdAt; tanpa patient link |
| POST /api/v1/reg/appointments | EP-REG-01 | reg.appointment.create | UNIT(request.unit) + PRAC + PAT | UNIT, pasien aktif dan praktisi eligible; id,appointmentCode,scheduledDate,status,polyclinicId; BOOKED |
| GET /api/v1/reg/appointments | EP-REG-02 | reg.appointment.list | UNIT(appointment.polyclinicId) | UNIT; id,appointmentCode,scheduledDate,status,polyclinicId |
| POST /api/v1/reg/appointments/:id/check-in | EP-REG-03 | reg.appointment.checkin | UNIT(appointment.polyclinicId) AND appointment.id=:id + PRAC + PAT | UNIT, appointment BOOKED dan match patient/poli/praktisi; id,registrationNumber,status; CAS CHECKED_IN |
| POST /api/v1/reg/registrations | EP-REG-04 | reg.registration.create | UNIT(request.unit) + PRAC + PAT | UNIT dan pasien/praktisi cocok; id,registrationNumber,status; override grant dan audit reason code |
| GET /api/v1/reg/registrations | EP-REG-05 | reg.registration.list | UNIT(registration.polyclinicId) OR ASSIGNED(registration.id) | UNIT atau ASSIGNED pharmacy/billing melalui encounter/invoice; id,registrationNumber,registrationDate,polyclinicId,status |
| PATCH /api/v1/reg/registrations/:id/cancel | EP-REG-06 | reg.registration.cancel | UNIT(registration.polyclinicId) AND registration.id=:id | UNIT dan id = path; id,registrationNumber,status; REGISTERED/IN_PROGRESS ke CANCELLED bila aturan state sah |
| GET /api/v1/reg/queues | EP-REG-07 | reg.queue.list | UNIT(queue.registration.polyclinicId) AND queue.polyclinicId=queue.registration.polyclinicId | UNIT via registration; id,displayNumber,status,polyclinicId |
| PATCH /api/v1/reg/queues/:id/status | EP-REG-08 | reg.queue.transition | UNIT(queue.registration.polyclinicId) AND queue.id=:id AND queue.polyclinicId=queue.registration.polyclinicId | UNIT via registration; id,displayNumber,status; CAS sesuai FSM queue, tanpa completion registration |

Field operasional baru pada kolom proyeksi merupakan DTO TO-BE. Nama nested key CLN-DETAIL/AGG dan aturan kondisional tujuan/role belum sepenuhnya merupakan serializer contract. Relasi grant fasilitas, care membership, lokasi dispensing dan audit bertenant memerlukan dukungan schema seperti dicatat pada rekonsiliasi. Deny hingga relasi tersedia.

## WS-06 · Otorisasi BPJS dan SATUSEHAT

Probe AS-IS telah mengonfirmasi `GET /api/v1/int-bpjs/referrals`. `GET /api/v1/int-bpjs/vclaim/rujukan` adalah discrepancy routing yang memerlukan keputusan kompatibilitas dan perbaikan implementasi. Jangan membuat grant untuk path yang tertimpa. Adapter mock membuktikan kontrak lokal yang terlihat di source; konektivitas dan kesiapan integrasi produksi belum diperiksa.

| Route efektif | Izin | Scope | Field maksimum / state | Mode | Test negatif |
|---|---|---|---|---|---|
| GET /api/v1/int-bpjs/participants | int-bpjs.participant.read | CTX(verified identity) | BPJS-CTX; eligibility,maskedCard,receipt | LOOKUP | T-EP-INT-BPJS-01-N; BPJS-01 |
| GET /api/v1/int-bpjs/vclaim/peserta/nokartu | int-bpjs.participant.read | CTX(verified card) | BPJS-CTX; eligibility,maskedCard,receipt | LOOKUP | T-EP-INT-BPJS-02-N; BPJS-01 |
| GET /api/v1/int-bpjs/vclaim/peserta/nik | int-bpjs.participant.read | CTX(verified NIK) | BPJS-CTX; eligibility,maskedCard,receipt | LOOKUP | T-EP-INT-BPJS-03-N; BPJS-01 |
| GET /api/v1/int-bpjs/referrals | int-bpjs.referral.read | CTX(verified referral) | BPJS-CTX; referralStatus,maskedReference,receipt | LOOKUP | T-EP-INT-BPJS-04-N; BPJS-01 |
| GET /api/v1/int-bpjs/vclaim/sep | int-bpjs.sep.list | CTX(sep.registration) | BPJS-CTX via registration; id,status,sepDate,maskedReference | READ | T-EP-INT-BPJS-05-N; BPJS-01 |
| POST /api/v1/int-bpjs/seps | int-bpjs.sep.create | CTX(registration) + match patient/card | BPJS-CTX registration/patient/card match; id,status,sepDate,maskedReference; create audit | SEP-ORDER | T-EP-INT-BPJS-06-N; BPJS-01 |
| POST /api/v1/int-bpjs/vclaim/sep | int-bpjs.sep.create | CTX(registration) + match patient/card | BPJS-CTX registration/patient/card match; id,status,sepDate,maskedReference; create audit | SEP-ORDER | T-EP-INT-BPJS-06-N; BPJS-01 |
| DELETE /api/v1/int-bpjs/seps/:sepId | int-bpjs.sep.cancel | CTX(sep.registration) AND sep.id=:sepId | BPJS-CTX dan id = path; id,status; active/revocable, grant cancel | SEP-CANCEL | T-EP-INT-BPJS-07-N; BPJS-01 |
| DELETE /api/v1/int-bpjs/vclaim/sep/:id | int-bpjs.sep.cancel | CTX(sep.registration) AND sep.id=:id | BPJS-CTX dan id = path; id,status; active/revocable, grant cancel | SEP-CANCEL | T-EP-INT-BPJS-08-N; BPJS-01 |
| GET /api/v1/int-bpjs/antrean/tasks | int-bpjs.task.list | CTX(task.registration) | BPJS-CTX melalui registration scope; registrationId,taskId,status | READ | T-EP-INT-BPJS-09-N; BPJS-01 |
| POST /api/v1/int-bpjs/antrean/task | int-bpjs.task.record | CTX(task.registration) + task eligibility | BPJS-CTX dan task eligible untuk state; registrationId,taskId,status; audit/requeue | TASK | T-EP-INT-BPJS-10-N; BPJS-01 |
| GET /api/v1/int-bpjs/icare | int-bpjs.icare.read | CARE(verified patient) | CARE via verified patient; eligibility,receipt | LOOKUP | T-EP-INT-BPJS-11-N; BPJS-01 |
| POST /api/v1/int-bpjs/icare/validate | int-bpjs.icare.read | CARE(verified patient) | CARE via verified patient; eligibility,receipt | LOOKUP | T-EP-INT-BPJS-12-N; BPJS-01 |
| GET /api/v1/int-bpjs/outbox | int-bpjs.outbox.list | OUT(BPJS) | OUT target BPJS; id,eventType,status,retryCount,createdAt | READ | T-EP-INT-BPJS-13-N; BPJS-01 |
| POST /api/v1/int-bpjs/outbox/:id/retry | int-bpjs.outbox.retry | OUT(BPJS) AND event.id=:id | OUT target BPJS dan id = path; id,status,retryCount; eligible→PENDING, CAS | RETRY | T-EP-INT-BPJS-14-N; BPJS-01 |
| GET /api/v1/int-bpjs/logs | int-bpjs.log.read | FAC(log) AND target=BPJS AND diagnostic grant | fasilitas dan grant diagnostik BPJS; id,serviceType,status,createdAt | READ | T-EP-INT-BPJS-15-N; BPJS-01 |
| GET /api/v1/int-ss/syncs | int-ss.sync.list | REF(mapping) OR OUT(SATUSEHAT) | OUT/REF scope; id,resourceType,status,createdAt | READ | T-EP-INT-SS-01-N; SS-01 |
| POST /api/v1/int-ss/patient/resolve-ihs | int-ss.patient.resolve | REF(patient identity) | REF dari pasien terverifikasi; id,status,receipt; tanpa IHS penuh | FHIR-RESOLVE | T-EP-INT-SS-02-N; SS-01 |
| POST /api/v1/int-ss/patients/:patientId/sync | int-ss.patient.enqueue | REF(patient) AND patient.id=:patientId | REF patient id = path; id,status,receipt | FHIR-QUEUE | T-EP-INT-SS-03-N; SS-01 |
| POST /api/v1/int-ss/encounter/sync | int-ss.encounter.enqueue | REF(encounter) AND encounter.id=request.encounterId | REF lewat encounter signed yang terlihat; id,status,receipt | FHIR-QUEUE | T-EP-INT-SS-04-N; SS-01 |
| POST /api/v1/int-ss/encounters/:encounterId/enqueue | int-ss.encounter.enqueue | REF(encounter) AND encounter.id=:encounterId | REF lewat encounter signed yang terlihat; id,status,receipt | FHIR-QUEUE | T-EP-INT-SS-05-N; SS-01 |
| POST /api/v1/int-ss/medication/sync | int-ss.medication.enqueue | REF(rx) AND rx matches dispensing | REF lewat prescription/dispensing yang terlihat; id,status,receipt | FHIR-QUEUE | T-EP-INT-SS-06-N; SS-01 |
| GET /api/v1/int-ss/mappings | int-ss.mapping.list | REF(mapping.localResourceType, mapping.localResourceId) | REF dari localResourceType,localResourceId; id,resourceType,status,syncedAt | READ | T-EP-INT-SS-07-N; SS-01 |
| GET /api/v1/int-ss/outbox | int-ss.outbox.list | OUT(SATUSEHAT) | OUT target SATUSEHAT; id,eventType,status,retryCount,createdAt | READ | T-EP-INT-SS-08-N; SS-01 |
| POST /api/v1/int-ss/outbox/:id/retry | int-ss.outbox.retry | OUT(SATUSEHAT) AND event.id=:id | OUT target SATUSEHAT dan id=path; id,status,retryCount; eligible→PENDING, CAS | RETRY | T-EP-INT-SS-09-N; SS-01 |

| Mode | Identitas, idempotency dan failure TO-BE |
|---|---|
| READ | Principal manusia scoped. Read hanya projection tercatat. Mask referensi, jangan sertakan raw body, token, URL upstream atau FHIR; log diagnostik menggunakan code allowlist. Tidak membuat outbox. |
| LOOKUP | Principal manusia memulai, bridge identity terpisah saat benar-benar diaktifkan. Validasi local binding sebelum lookup. Tidak persist raw browser payload; failure teredaksi dan audit purpose/results. Cache/lookup hanya berdasarkan target, objek dan konteks yang sah. |
| SEP-ORDER | Registration, pasien dan identitas kartu harus konsisten. Satu request per operation intent, validasi cakupan/state server dan catat receipt; operasi upstream yang hasilnya ambigu perlu rekonsiliasi sebelum retry untuk mencegah duplikasi. |
| SEP-CANCEL | Grant cancel, alasan terkontrol, SEP masih eligible dalam registration scoped. Repeated intent mengembalikan outcome kanonik, jangan mengirim pembatalan kedua kali sebelum reconcile. |
| TASK | Task eligible terhadap episode dan timestamp server. Dedup berdasarkan target, registration, task, versi intent. Simpan event dan audit satu transaksi; dispatcher terpisah. |
| FHIR-RESOLVE | Binding identitas pasien diverifikasi; tidak mengembalikan IHS penuh atau bundle. Mapping yang sama dapat dipakai kembali dalam scope. Konflik identitas ditolak dan memerlukan rekonsiliasi. |
| FHIR-QUEUE | Event idempotent menurut target, resource, local id dan revisi. Encounter final / prescription sesuai operasi. Service account SYSTEM hanya mengirim resource/target yang diotorisasi. Simpan event dan audit atomik; respons hanya receipt. |
| RETRY | Grant retry terpisah. Scoped aggregate dan target harus cocok. Eligible FAILED_RETRYABLE, atau DEAD_LETTER dengan otorisasi recovery terpisah. CAS state menjadi PENDING, satu requeue per versi, jangan dispatch inline. Bila hasil masih ambigu, reconcile dahulu. Audit actor, target, state awal/akhir dan correlation ID tanpa payload. |

Aturan fail closed berlaku saat tipe/ID mapping, source state, approval recovery atau entitlement belum dapat dibuktikan. Test negatif memverifikasi tidak ada mapping, SEP, task, requeue, dispatch, atau payload write baru. Registry role worker dan classifier eligibility state adalah dependensi implementasi; endpoint browser tidak menjalankan identitas SYSTEM.

### WS-06 · Kontrak deduplikasi, replay dan status

Tuple di bawah adalah usulan logical key dengan namespace fasilitas + target. Encode canonical secara deterministik sebelum hash. Simpan digest dan ownership di sisi server. Jangan memakai NIK/nomor kartu/FHIR payload mentah sebagai key log. Idempotency replay harus memeriksa kembali grant, scope dan digest request. Replay dengan digest berbeda mengembalikan 409, tanpa write atau call. Request yang masih berjalan mengembalikan receipt yang sama dengan status pending. Outcome ambigu menjadi pending reconciliation, tanpa pengiriman ulang sampai dispatcher membuktikan outcome atau operator berhak menyelesaikannya. Outcome upstream diterjemahkan ke code allowlist; detailnya hanya di storage terbatas.

| Operasi | Logical key dan source state | Hasil minimum |
|---|---|---|
| BPJS lookup participant/referral/iCare | Tanpa key mutasi. Predicate identitas/episode dinilai per request. Jika cache diizinkan, gunakan identitas internal opaque, jenis lookup dan versi scope serta purpose. | Participant eligibility, maskedCard, receipt; referralStatus, maskedReference, receipt; iCare eligibility, receipt. |
| BPJS SEP create | registrationId + createIntentId server; cek patient dan identitas konsisten, registrasi aktif sesuai konfigurasi. Dedupe intent setelah lock registration. | id, status, sepDate, maskedReference. |
| BPJS SEP cancel | sepId + cancelIntentId server; SEP ACTIVE, scoped registration, reason code. Retry reason/payload yang berubah perlu intent baru hanya jika state masih eligible. | id, status. |
| BPJS antrean task | registrationId + taskId + taskRevision, state episode eligible dan task order valid. | registrationId, taskId, status. |
| SS resolve/patient enqueue | patientId + identityRevision untuk resolve, patientId + patientVersion untuk enqueue. Gunakan patient aktif dan identitas yang diverifikasi lokal. | id, status, receipt; tidak mengembalikan raw IHS. |
| SS encounter enqueue | encounterId + signedRevision; status SIGNED/AMENDED dan revisi final yang sah. | id, status, receipt. |
| SS medication | prescriptionId + resourceType + sourceRevision; MedicationRequest memakai ORDERED/VERIFIED/DISPENSED dengan prescriber sah dan encounter final; MedicationDispense hanya untuk DISPENSED dan versi penyerahan yang dibuktikan. CANCELLED ditolak untuk enqueue create. | id, status, receipt. |
| SS mapping read | Allowlist Patients, Encounters, dan resep/dispensing sesuai nilai resource type internal canonical. Resolve polymorphic local ID → UUID tipe sah → resource tercakup. Unknown type/ID ditahan. | id, resourceType, status, syncedAt. |
| Outbox list / retry | target + eventId + retryGeneration. Requeue hanya FAILED_RETRYABLE, atau DEAD_LETTER dengan grant recovery dan approval eksplisit. PROCESSING, PENDING dan SUCCEEDED tidak boleh menyebabkan enqueue baru. Ambiguous outcome tetap di reconciliation. | List id,eventType,status,retryCount,createdAt; retry id,status,retryCount. |

Driver SYSTEM mengklaim kerja dan menyimpan outcome secara idempoten per generation, tanpa memperluas grant principal browser. Commit event dan audit sebelum side effect yang bisa dipulihkan melalui reconciliation. Policy peta task/state lokal, code downstream dan endpoint vendor tetap adapter configuration. Fixture hanya mock. Audit menautkan aktor, intent, outcome, target dan correlation ID; tidak menyimpan raw payload dalam response atau audit metadata.
