# rbac-role-permission-matrix.md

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

| Role | Izin kandidat dari endpoint |
|---|---|
| ADMIN | bi.report.refresh, core.session.refresh, core.session.logout, core.session.read, core.unit.read, core.unit.create, core.audit.read, int-bpjs.outbox.list, int-bpjs.outbox.retry, int-bpjs.log.read, int-ss.sync.list, int-ss.mapping.list, int-ss.outbox.list, int-ss.outbox.retry |
| REGISTRATION | core.session.refresh, core.session.logout, core.session.read, core.unit.read, int-bpjs.participant.read, int-bpjs.referral.read, int-bpjs.sep.list, int-bpjs.sep.create, int-bpjs.sep.cancel, int-bpjs.task.list, int-bpjs.task.record, int-ss.patient.resolve, int-ss.patient.enqueue, pat.patient.create, pat.patient.search, pat.patient.read, pat.patient.update, reg.appointment.create, reg.appointment.list, reg.appointment.checkin, reg.registration.create, reg.registration.list, reg.registration.cancel, reg.queue.list, reg.queue.transition |
| DOCTOR | cln.encounter.list, cln.encounter.read, cln.history.read, cln.encounter.write, cln.encounter.sign, cln.encounter.addendum, core.session.refresh, core.session.logout, core.session.read, core.unit.read, int-bpjs.task.list, int-bpjs.task.record, int-bpjs.icare.read, int-ss.patient.resolve, int-ss.patient.enqueue, int-ss.encounter.enqueue, pat.patient.search, pat.patient.read, pha.medicine.list, pha.prescription.list, pha.prescription.read, pha.prescription.create, pha.prescription.cancel, reg.appointment.list, reg.registration.list, reg.queue.list, reg.queue.transition |
| NURSE | cln.encounter.list, cln.encounter.read, cln.history.read, cln.encounter.write, core.session.refresh, core.session.logout, core.session.read, core.unit.read, int-bpjs.task.list, int-bpjs.task.record, pat.patient.search, pat.patient.read, pha.medicine.list, pha.prescription.list, pha.prescription.read, reg.appointment.list, reg.registration.list, reg.queue.list, reg.queue.transition |
| PHARMACY | core.session.refresh, core.session.logout, core.session.read, core.unit.read, int-bpjs.task.list, int-bpjs.task.record, int-ss.medication.enqueue, pat.patient.search, pat.patient.read, pha.medicine.list, pha.medicine.create, pha.medicine.update, pha.stock.receive, pha.stock.adjust, pha.prescription.list, pha.prescription.read, pha.prescription.verify, pha.prescription.dispense, pha.stock.list, reg.registration.list |
| CASHIER | bil.invoice.list, bil.invoice.read, bil.invoice.generate, bil.invoice.issue, bil.payment.record, bil.invoice.void, bil.summary.read, core.session.refresh, core.session.logout, core.session.read, core.unit.read, pat.patient.search, pat.patient.read, pha.medicine.list, reg.registration.list |
| MANAGEMENT | bi.summary.read, bi.visits.read, bi.diagnosis.read, bi.revenue.read, bi.patient.read, bi.performance.read, bi.report.export, bil.summary.read, core.session.refresh, core.session.logout, core.session.read, core.unit.read |

DOCTOR memerlukan grant terpisah untuk create/update, NURSE untuk assessment; override pendaftaran, void, retry dan approval stok memerlukan delegasi eksplisit. PMIK, MIDWIFE, FINANCE, CASEMIX, AUDITOR, INTEGRATION_OPERATOR, INPATIENT_NURSE, SUPER_ADMIN merupakan kandidat nonaktif. Gunakan NURSE dengan penempatan bangsal, shift dan izin tambahan terlebih dahulu. Pisahkan role inpatient hanya jika batas operasional tidak bisa dijaga melalui penugasan dan kompetensi.
