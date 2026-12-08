# rbac-permission-catalog.md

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

| Izin | Endpoint saat ini | Fase |
|---|---|---|
| bi.summary.read | EP-BI-01 | IV |
| bi.visits.read | EP-BI-02 | IV |
| bi.diagnosis.read | EP-BI-03 | IV |
| bi.revenue.read | EP-BI-04 | IV |
| bi.patient.read | EP-BI-05 | IV |
| bi.performance.read | EP-BI-06 | IV |
| bi.report.export | EP-BI-07 | IV |
| bi.report.refresh | EP-BI-08 | IV |
| bil.invoice.list | EP-BIL-01 | III |
| bil.invoice.read | EP-BIL-02 | III |
| bil.invoice.generate | EP-BIL-03 | III |
| bil.invoice.issue | EP-BIL-04 | III |
| bil.payment.record | EP-BIL-05 | III |
| bil.invoice.void | EP-BIL-06 | III |
| bil.summary.read | EP-BIL-07 | III |
| cln.encounter.list | EP-CLN-01 | II |
| cln.encounter.read | EP-CLN-02 | II |
| cln.history.read | EP-CLN-03 | II |
| cln.encounter.write | EP-CLN-04 | II |
| cln.encounter.sign | EP-CLN-05 | II |
| cln.encounter.addendum | EP-CLN-06 | II |
| core.session.refresh | EP-CORE-03 | I |
| core.session.logout | EP-CORE-04 | I |
| core.session.read | EP-CORE-05 | I |
| core.unit.read | EP-CORE-06 | I |
| core.unit.create | EP-CORE-07 | I |
| core.audit.read | EP-CORE-08 | I |
| int-bpjs.participant.read | EP-INT-BPJS-01, EP-INT-BPJS-02, EP-INT-BPJS-03 | IV |
| int-bpjs.referral.read | EP-INT-BPJS-04 | IV |
| int-bpjs.sep.list | EP-INT-BPJS-05 | IV |
| int-bpjs.sep.create | EP-INT-BPJS-06 | IV |
| int-bpjs.sep.cancel | EP-INT-BPJS-07, EP-INT-BPJS-08 | IV |
| int-bpjs.task.list | EP-INT-BPJS-09 | IV |
| int-bpjs.task.record | EP-INT-BPJS-10 | IV |
| int-bpjs.icare.read | EP-INT-BPJS-11, EP-INT-BPJS-12 | IV |
| int-bpjs.outbox.list | EP-INT-BPJS-13 | IV |
| int-bpjs.outbox.retry | EP-INT-BPJS-14 | IV |
| int-bpjs.log.read | EP-INT-BPJS-15 | IV |
| int-ss.sync.list | EP-INT-SS-01 | IV |
| int-ss.patient.resolve | EP-INT-SS-02 | IV |
| int-ss.patient.enqueue | EP-INT-SS-03 | IV |
| int-ss.encounter.enqueue | EP-INT-SS-04, EP-INT-SS-05 | IV |
| int-ss.medication.enqueue | EP-INT-SS-06 | IV |
| int-ss.mapping.list | EP-INT-SS-07 | IV |
| int-ss.outbox.list | EP-INT-SS-08 | IV |
| int-ss.outbox.retry | EP-INT-SS-09 | IV |
| pat.patient.create | EP-PAT-01 | II |
| pat.patient.search | EP-PAT-02 | II |
| pat.patient.read | EP-PAT-03 | II |
| pat.patient.update | EP-PAT-04 | II |
| pha.medicine.list | EP-PHA-01 | III |
| pha.medicine.create | EP-PHA-02 | III |
| pha.medicine.update | EP-PHA-03 | III |
| pha.stock.receive | EP-PHA-04, EP-PHA-05 | III |
| pha.stock.adjust | EP-PHA-06 | III |
| pha.prescription.list | EP-PHA-07 | III |
| pha.prescription.read | EP-PHA-08 | III |
| pha.prescription.create | EP-PHA-09 | III |
| pha.prescription.verify | EP-PHA-10 | III |
| pha.prescription.dispense | EP-PHA-11 | III |
| pha.prescription.cancel | EP-PHA-12 | III |
| pha.stock.list | EP-PHA-13 | III |
| reg.appointment.create | EP-REG-01 | II |
| reg.appointment.list | EP-REG-02 | II |
| reg.appointment.checkin | EP-REG-03 | II |
| reg.registration.create | EP-REG-04 | II |
| reg.registration.list | EP-REG-05 | II |
| reg.registration.cancel | EP-REG-06 | II |
| reg.queue.list | EP-REG-07 | II |
| reg.queue.transition | EP-REG-08 | II |
| cln.encounter.create | EP-CLN-04, keputusan in-handler | II |
| cln.encounter.update | EP-CLN-04, keputusan in-handler | II |
| cln.assessment.record | EP-CLN-04, keputusan in-handler | II |
| reg.registration.override | EP-REG-04, izin tambahan | II |
| pha.stock.approve | Fungsi approval diusulkan | III |
| pha.dispensing.reject | Fungsi penolakan dispensing diusulkan | III |
| bil.payment.refund | Fungsi refund diusulkan | III |
| core.emergency.activate | Fungsi break-glass diusulkan | V |

Izin yang tidak dikenal ditolak. Alias menggunakan kebijakan kanonik bersama. Katalog aksi yang belum memiliki endpoint tidak mengaktifkan akses.

## Kandidat izin tanpa route baseline · final closure

`reg.registration.complete` mengotorisasi completion administratif eksplisit pada registrasi scoped yang memenuhi clinical sign dan checklist unit. `pha.dispensing.reject` mengotorisasi penolakan proses dispensing tanpa membatalkan order klinis. `bil.payment.refund` mengotorisasi reversal sesuai approval dan ledger. Kandidat ini tidak menambah jumlah 83 route. Penggunaan grant dan keputusan approval dirinci di kebijakan klinis dan pemisahan tugas. Recovery DEAD_LETTER dan checker refund perlu grant terpisah sebelum endpoint diberlakukan; jangan fallback ke ADMIN.
