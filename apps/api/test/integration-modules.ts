import { browserTarget, verifyBrowserTarget } from './browser/verified-target';
import * as assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { UnitAccessService } from '../src/modules/core/unit-access.service';
import { ConflictException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { clinicDate, clinicDayStart, DAY_MS } from '../src/clinic-date';
import { BiService } from '../src/modules/bi/bi.service';
import { AuditService } from '../src/modules/core/audit.service';
import { BilService } from '../src/modules/bil/bil.service';
import { PhaService } from '../src/modules/pha/pha.service';
import { PrismaService } from '../src/prisma/prisma.service';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL wajib menunjuk database integration test lokal.');
const parsedDatabaseUrl = new URL(databaseUrl);
const databaseName = parsedDatabaseUrl.pathname.replace(/^\//, '');
if (!browserTarget(parsedDatabaseUrl) && (!['127.0.0.1', 'localhost', '::1'].includes(parsedDatabaseUrl.hostname) || !databaseName.endsWith('_test'))) {
  throw new Error('PENGAMAN: integration test hanya boleh dijalankan pada PostgreSQL lokal dengan nama database berakhiran _test.');
}

const prisma = new PrismaClient();
const bil = new BilService(prisma as unknown as PrismaService);
const audit = new AuditService(prisma as unknown as PrismaService);
const unitAccess = new UnitAccessService(new ConfigService({ OUTPATIENT_ABAC_MODE: 'OFF' }), prisma as unknown as PrismaService, audit);
const pha = new PhaService(prisma as unknown as PrismaService, bil, unitAccess);
const bi = new BiService(prisma as unknown as PrismaService, audit);
const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const today = clinicDate();
const futureDate = (days: number) => new Date(today.getTime() + days * DAY_MS).toISOString().slice(0, 10);

let roleId: string | undefined;
let actorId: string | undefined;
let clinicId: string | undefined;
let patientId: string | undefined;
let medicineId: string | undefined;
const registrationIds: string[] = [];

async function createRegistration(registrationNumber: string, payerType = 'INSURANCE') {
  const registration = await prisma.regRegistration.create({
    data: {
      registrationNumber,
      patientId: patientId!,
      polyclinicId: clinicId!,
      registrationDate: today,
      payerType,
      status: 'REGISTERED',
      isDummy: true,
    },
  });
  registrationIds.push(registration.id);
  return registration;
}

async function cleanup() {
  if (actorId) await prisma.coreAuditLog.deleteMany({ where: { actorId } });
  if (registrationIds.length) {
    await prisma.regRegistration.deleteMany({ where: { id: { in: registrationIds } } });
  }
  if (medicineId) {
    await prisma.phaStockReceipt.deleteMany({ where: { medicineId } });
    await prisma.phaStockMovement.deleteMany({ where: { medicineId } });
    await prisma.phaStockBatch.deleteMany({ where: { medicineId } });
    await prisma.phaMedicine.deleteMany({ where: { id: medicineId } });
  }
  if (patientId) await prisma.patPatient.deleteMany({ where: { id: patientId } });
  if (clinicId) await prisma.coreClinicUnit.deleteMany({ where: { id: clinicId } });
  if (actorId) await prisma.coreUser.deleteMany({ where: { id: actorId } });
  if (roleId) await prisma.coreRole.deleteMany({ where: { id: roleId } });
}

async function run() {
  await prisma.$connect();
  await verifyBrowserTarget(prisma, parsedDatabaseUrl);
  try {
    const currentDoctorRole = await prisma.coreRole.findUnique({ where: { code: 'DOCTOR' } });
    const role = currentDoctorRole ?? await prisma.coreRole.create({ data: { code: 'DOCTOR', name: 'Integration Test', permissions: [] } });
    if (!currentDoctorRole) roleId = role.id;
    const actor = await prisma.coreUser.create({
      data: { username: `it_${suffix}`, fullName: 'Dummy Integration Actor', passwordHash: 'test-only', roleId: role.id },
    });
    actorId = actor.id;
    const clinic = await prisma.coreClinicUnit.create({ data: { code: `IT${suffix.slice(-8)}`, name: 'Dummy Test Clinic', unitType: 'POLYCLINIC' } });
    clinicId = clinic.id;
    const patient = await prisma.patPatient.create({
      data: { mrn: `IT-${suffix}`, fullName: 'Dummy Integration Patient', gender: 'UNKNOWN', birthDate: new Date('2000-01-01T00:00:00.000Z'), isDummy: true },
    });
    patientId = patient.id;

    const registration = await createRegistration(`IT-REG-${suffix}-1`, 'SELF_PAY');
    const encounter = await prisma.clnEncounter.create({
      data: { encounterNumber: `IT-ENC-${suffix}`, registrationId: registration.id, practitionerId: actor.id, status: 'IN_PROGRESS', isDummy: true },
    });

    const medicine = await pha.createMedicine({
      code: `IT-${suffix.slice(-12)}`,
      name: 'Dummy FEFO Test Medicine',
      genericName: 'Integration Test',
      unitPrice: 5,
      minStock: 0,
      initialBatchNumber: `LATE-${suffix}`,
      initialExpiredDate: futureDate(60),
      initialQty: 2,
      purchasePrice: 1,
    }, actor.id);
    medicineId = medicine.id;
    await pha.receiveStock(medicine.id, {
      requestId: randomUUID(),
      batchNumber: `EARLY-${suffix}`,
      expiredDate: futureDate(30),
      quantity: 5,
      purchasePrice: 1,
    }, actor.id);

    const prescription = await pha.createPrescription({
      encounterId: encounter.id,
      items: [{ medicineId: medicine.id, quantity: 4, dosageSigna: '1 tablet, dummy test' }],
    }, actor.id, 'DOCTOR');
    await pha.verifyPrescription(prescription.id, actor.id);
    const cancelledRx = await pha.createPrescription({
      encounterId: encounter.id,
      items: [{ medicineId: medicine.id, quantity: 1, dosageSigna: 'Synthetic cancellation' }],
    }, actor.id, 'DOCTOR');
    const cancelReason = 'Synthetic private clinical cancellation explanation';
    await pha.cancelPrescription(cancelledRx.id, cancelReason, actor.id, 'DOCTOR');
    const cancelAudit = await prisma.coreAuditLog.findFirstOrThrow({ where: { entityId: cancelledRx.id, action: 'PRESCRIPTION_CANCEL' } });
    assert.equal(cancelAudit.actorId, actor.id);
    assert.deepEqual(cancelAudit.metadata, { prescriptionNumber: cancelledRx.prescriptionNumber, reasonCode: 'PRESCRIPTION_CANCELLED' });
    assert.equal((await prisma.phaPrescription.findUniqueOrThrow({ where: { id: cancelledRx.id } })).cancelReason, cancelReason);
    await assert.rejects(bil.generateInvoice({ registrationId: registration.id }, actor.id), ConflictException);
    await prisma.clnEncounter.update({ where: { id: encounter.id }, data: { status: 'SIGNED', signedAt: new Date() } });
    const earlyInvoice = await bil.generateInvoice({ registrationId: registration.id, registrationFee: 100 }, actor.id);
    assert.equal(Number(earlyInvoice.totalAmount), 120);
    const medicationRows = earlyInvoice.items.filter((item) => item.itemCategory === 'PHA_MEDICATION');
    assert.equal(medicationRows.length, 1);
    assert.equal(medicationRows[0].referenceId, prescription.items[0].id);
    assert.equal(medicationRows[0].quantity, 4);
    await assert.rejects(pha.dispensePrescription(prescription.id, actor.id), ConflictException);
    const initiallyPaid = await bil.recordPayment(earlyInvoice.id, { idempotencyKey: randomUUID(), paymentMethod: 'CASH', amount: 100 }, actor.id);
    assert.equal(initiallyPaid.status, 'PARTIAL');

    // A legacy paid invoice without an item for this prescription cannot authorize a handoff.
    await prisma.bilInvoice.update({
      where: { id: earlyInvoice.id },
      data: {
        items: { delete: { id: medicationRows[0].id } },
        subtotalAmount: 100, totalAmount: 100, remainingAmount: 0, status: 'PAID',
      },
    });
    await assert.rejects(pha.dispensePrescription(prescription.id, actor.id), ConflictException);
    const reconciled = await Promise.all([
      bil.generateInvoice({ registrationId: registration.id }, actor.id),
      bil.generateInvoice({ registrationId: registration.id }, actor.id),
    ]);
    for (const result of reconciled) {
      assert.equal(result.items.filter((item) => item.itemCategory === 'PHA_MEDICATION').length, 1);
      assert.equal(Number(result.remainingAmount), 20);
    }
    const partial = await bil.recordPayment(earlyInvoice.id, { idempotencyKey: randomUUID(), paymentMethod: 'CASH', amount: 5 }, actor.id);
    assert.equal(partial.status, 'PARTIAL');
    assert.equal(Number(partial.remainingAmount), 15);
    const paid = await bil.recordPayment(earlyInvoice.id, { idempotencyKey: randomUUID(), paymentMethod: 'QRIS', amount: 15, referenceNumber: `IT-REF-${suffix}` }, actor.id);
    assert.equal(paid.status, 'PAID');
    assert.equal(Number(paid.remainingAmount), 0);

    const dispensed = await pha.dispensePrescription(prescription.id, actor.id);
    assert.equal(dispensed.status, 'DISPENSED');
    const batches = await prisma.phaStockBatch.findMany({ where: { medicineId: medicine.id }, orderBy: { expiredDate: 'asc' } });
    assert.equal(batches.length, 2, 'harus ada dua batch uji');
    assert.equal(batches[0].remainingQty, 1, 'FEFO harus memakai batch yang kedaluwarsa paling awal');
    assert.equal(batches[1].remainingQty, 2, 'batch dengan kedaluwarsa lebih lama tidak boleh dipakai sebelum batch awal habis');
    const dispenseMovements = await prisma.phaStockMovement.findMany({ where: { medicineId: medicine.id, movementType: 'OUT_DISPENSE' } });
    assert.equal(dispenseMovements.reduce((sum, movement) => sum + Math.abs(movement.quantity), 0), 4);

    const invoice = await bil.getInvoice(earlyInvoice.id);
    assert.equal(Number(invoice.totalAmount), 120, 'penyerahan tidak menagihkan biaya obat kedua kali');
    assert.equal(invoice.status, 'PAID');
    assert.deepEqual(invoice.payments, paid.payments);
    const duplicateInvoice = await bil.generateInvoice({ registrationId: registration.id, registrationFee: 999 }, actor.id);
    assert.equal(duplicateInvoice.id, invoice.id, 'pembuatan invoice berulang harus idempotent per registrasi');
    assert.equal(duplicateInvoice.items.length, invoice.items.length);

    const zeroRegistration = await createRegistration(`IT-REG-${suffix}-0`);
    const zeroInvoice = await bil.generateInvoice({
      registrationId: zeroRegistration.id, registrationFee: 25, discountAmount: 25,
    }, actor.id);
    assert.equal(zeroInvoice.status, 'PAID');
    assert.equal(zeroInvoice.payments.length, 0);
    await prisma.bilInvoice.update({ where: { id: zeroInvoice.id }, data: { status: 'ISSUED' } });
    const zeroSettled = await bil.generateInvoice({ registrationId: zeroRegistration.id }, actor.id);
    assert.equal(zeroSettled.status, 'PAID');
    assert.equal(zeroSettled.payments.length, 0);

    const voidRegistration = await createRegistration(`IT-REG-${suffix}-2`);
    await assert.rejects(
      bil.generateInvoice({ registrationId: voidRegistration.id, registrationFee: 25, discountAmount: 26 }, actor.id),
      'diskon melebihi subtotal harus ditolak',
    );
    const voidable = await bil.generateInvoice({ registrationId: voidRegistration.id, registrationFee: 25 }, actor.id);
    const voided = await bil.voidInvoice(voidable.id, 'Dummy integration test void', actor.id);
    assert.equal(voided.status, 'VOID', 'invoice tanpa pembayaran harus dapat di-void');

    const voidEncounter = await prisma.clnEncounter.create({
      data: { encounterNumber: `IT-ENC-VOID-${suffix}`, registrationId: voidRegistration.id, practitionerId: actor.id },
    });
    const voidPrescription = await pha.createPrescription({
      encounterId: voidEncounter.id,
      items: [{ medicineId: medicine.id, quantity: 1, dosageSigna: 'Dummy test' }],
    }, actor.id, 'DOCTOR');
    await pha.verifyPrescription(voidPrescription.id, actor.id);
    const delivered = await pha.dispensePrescription(voidPrescription.id, actor.id);
    const replacement = await prisma.bilInvoice.findFirstOrThrow({
      where: { registrationId: voidRegistration.id, status: 'ISSUED' },
      include: { items: true },
    });
    assert.notEqual(replacement.id, voided.id);
    assert.deepEqual(replacement.items.map(({ itemCategory, referenceId }) => [itemCategory, referenceId]), [
      ['PHA_MEDICATION', delivered.items[0].id],
    ]);
    assert.equal(Number(replacement.remainingAmount), 5);
    assert.equal((await bil.getInvoice(voided.id)).status, 'VOID');
    assert.equal((await bil.generateInvoice({ registrationId: voidRegistration.id }, actor.id)).id, replacement.id);

    await bil.voidInvoice(replacement.id, 'Uji penerbitan ulang invoice', actor.id);
    const regenerated = await Promise.all([
      bil.generateInvoice({ registrationId: voidRegistration.id }, actor.id),
      bil.generateInvoice({ registrationId: voidRegistration.id }, actor.id),
    ]);
    assert.equal(regenerated[0].id, regenerated[1].id);
    assert.notEqual(regenerated[0].id, replacement.id);
    assert.equal(regenerated[0].items.length, 1);
    assert.equal(Number(regenerated[0].totalAmount), 5);

    const concurrentRegistration = await createRegistration(`IT-REG-${suffix}-3`);
    const concurrentInvoice = await bil.generateInvoice({ registrationId: concurrentRegistration.id, registrationFee: 100 }, actor.id);
    const concurrentPayments = await Promise.allSettled([
      bil.recordPayment(concurrentInvoice.id, { idempotencyKey: randomUUID(), paymentMethod: 'CASH', amount: 60 }, actor.id),
      bil.recordPayment(concurrentInvoice.id, { idempotencyKey: randomUUID(), paymentMethod: 'CASH', amount: 60 }, actor.id),
    ]);
    const concurrentlyPaid = await prisma.bilInvoice.findUniqueOrThrow({ where: { id: concurrentInvoice.id } });
    assert.ok(Number(concurrentlyPaid.paidAmount) <= Number(concurrentlyPaid.totalAmount), 'pembayaran bersamaan tidak boleh melampaui total invoice');
    assert.equal(concurrentPayments.filter((result) => result.status === 'fulfilled').length, 1, 'hanya satu pembayaran 60 dari dua permintaan bersamaan yang boleh diterima');

    const racingRegistration = await createRegistration(`IT-REG-${suffix}-4`);
    const racingEncounter = await prisma.clnEncounter.create({
      data: { encounterNumber: `IT-ENC-RACE-${suffix}`, registrationId: racingRegistration.id, practitionerId: actor.id },
    });
    const racingPrescription = await pha.createPrescription({
      encounterId: racingEncounter.id,
      items: [{ medicineId: medicine.id, quantity: 1, dosageSigna: 'Dummy test' }],
    }, actor.id, 'DOCTOR');
    await pha.verifyPrescription(racingPrescription.id, actor.id);
    const [racingInvoice] = await Promise.all([
      bil.generateInvoice({ registrationId: racingRegistration.id }, actor.id),
      pha.dispensePrescription(racingPrescription.id, actor.id),
    ]);
    const finalInvoice = await bil.getInvoice(racingInvoice.id);
    assert.equal(finalInvoice.items.length, 1);
    assert.equal(Number(finalInvoice.remainingAmount), 5);
    assert.equal(finalInvoice.status, 'ISSUED');

    const bpjsRegistration = await createRegistration(`IT-REG-${suffix}-BPJS`, 'BPJS');
    const bpjsEncounter = await prisma.clnEncounter.create({
      data: {
        encounterNumber: `IT-ENC-BPJS-${suffix}`, registrationId: bpjsRegistration.id,
        practitionerId: actor.id, status: 'IN_PROGRESS',
      },
    });
    const bpjsPrescription = await pha.createPrescription({
      encounterId: bpjsEncounter.id,
      items: [{ medicineId: medicine.id, quantity: 1, dosageSigna: 'Synthetic drug instruction' }],
    }, actor.id, 'DOCTOR');
    await pha.verifyPrescription(bpjsPrescription.id, actor.id);
    await prisma.clnEncounter.update({ where: { id: bpjsEncounter.id }, data: { status: 'SIGNED', signedAt: new Date() } });
    await assert.rejects(pha.dispensePrescription(bpjsPrescription.id, actor.id), ConflictException);
    await prisma.bpjsSepRecord.create({
      data: {
        sepNumber: `MOCK-IT-SEP-${suffix}`, registrationId: bpjsRegistration.id,
        noKartu: '0000000000000', poliTujuan: 'SYNTHETIC', sepDate: today,
      },
    });
    assert.equal((await pha.dispensePrescription(bpjsPrescription.id, actor.id)).status, 'DISPENSED');
    assert.equal(await prisma.bilInvoice.count({ where: { registrationId: bpjsRegistration.id } }), 0);

    const retryRegistration = await createRegistration(`IT-REG-${suffix}-5`);
    const retryInvoice = await bil.generateInvoice({ registrationId: retryRegistration.id, registrationFee: 100 }, actor.id);
    const paymentAttempt = { idempotencyKey: randomUUID(), paymentMethod: 'CASH', amount: 25 } as const;
    const repeated = await Promise.all([
      bil.recordPayment(retryInvoice.id, paymentAttempt, actor.id),
      bil.recordPayment(retryInvoice.id, paymentAttempt, actor.id),
    ]);
    for (const result of repeated) {
      assert.equal(result.payments.length, 1);
      assert.equal(result.payments[0].receiptNumber, repeated[0].payments[0].receiptNumber);
      assert.equal(Number(result.paidAmount), 25);
      assert.equal(Number(result.remainingAmount), 75);
    }
    const firstPayment = repeated[0].payments[0];
    assert.equal(await prisma.coreAuditLog.count({
      where: { moduleCode: 'BIL', action: 'PAYMENT_CREATE', entityId: firstPayment.id },
    }), 1);

    await assert.rejects(
      bil.recordPayment(retryInvoice.id, { ...paymentAttempt, amount: 30 }, actor.id),
      ConflictException,
    );
    const secondInstallment = await bil.recordPayment(retryInvoice.id, {
      ...paymentAttempt, idempotencyKey: randomUUID(),
    }, actor.id);
    assert.equal(secondInstallment.payments.length, 2, 'cicilan baru dengan nominal sama tetap sah');
    assert.equal(Number(secondInstallment.paidAmount), 50);

    const finalPayment = { ...paymentAttempt, idempotencyKey: randomUUID(), amount: 50 };
    const settled = await bil.recordPayment(retryInvoice.id, finalPayment, actor.id);
    const retriedSettlement = await bil.recordPayment(retryInvoice.id, finalPayment, actor.id);
    assert.equal(retriedSettlement.status, 'PAID');
    assert.deepEqual(retriedSettlement.payments, settled.payments);
    assert.equal(retriedSettlement.payments.length, 3);

    const reportDate = '2026-06-02';
    const midnightWib = new Date('2026-06-01T17:00:00.000Z');
    const beforeMidnightWib = new Date('2026-06-01T16:59:59.999Z');
    const nextMidnightWib = new Date('2026-06-02T17:00:00.000Z');
    assert.equal(clinicDate(beforeMidnightWib).toISOString().slice(0, 10), '2026-06-01');
    assert.equal(clinicDate(midnightWib).toISOString().slice(0, 10), reportDate);
    assert.equal(clinicDayStart(clinicDate(midnightWib)).toISOString(), midnightWib.toISOString());
    assert.ok(invoice.invoiceNumber.startsWith(`INV-${clinicDate(invoice.createdAt).toISOString().slice(0, 10).replace(/-/g, '')}-`));
    for (const payment of paid.payments) {
      assert.ok(payment.receiptNumber.startsWith(`RCP-${clinicDate(payment.paidAt).toISOString().slice(0, 10).replace(/-/g, '')}-`));
    }

    await prisma.bilInvoice.update({ where: { id: invoice.id }, data: { createdAt: midnightWib } });
    const partialId = partial.payments.find((payment) => payment.id !== initiallyPaid.payments[0].id)!.id;
    await prisma.bilPayment.updateMany({ where: { invoiceId: invoice.id }, data: { paidAt: nextMidnightWib } });
    await prisma.bilPayment.update({ where: { id: partialId }, data: { paidAt: midnightWib } });
    const result = await bil.dailySummary(reportDate);
    assert.equal(result.date, reportDate);
    assert.equal(result.totalBilled, 120);
    assert.equal(result.totalCollected, 5);
    assert.deepEqual((await bil.listInvoices({ date: reportDate })).map((item) => item.id), [invoice.id]);

    await prisma.regRegistration.update({
      where: { id: registration.id }, data: { registrationDate: new Date('2026-06-01T00:00:00.000Z') },
    });
    const reportFilters = { fromDate: reportDate, toDate: reportDate, polyclinicId: clinic.id, payerType: 'SELF_PAY' };
    const [breakdown, biSummary] = await Promise.all([
      bi.getRevenueBreakdown(reportFilters),
      bi.getSummary(reportFilters),
    ]);
    assert.deepEqual(breakdown.byPaymentMethod, [{ paymentMethod: 'CASH', amount: result.totalCollected }]);
    assert.equal(biSummary.kpis.collectedRevenue, result.totalCollected);
    const otherPayer = await bi.getRevenueBreakdown({ ...reportFilters, payerType: 'BPJS' });
    assert.deepEqual(otherPayer.byPaymentMethod, []);

    await prisma.phaPrescription.update({ where: { id: prescription.id }, data: { createdAt: midnightWib } });
    assert.ok((await pha.listPrescriptions({ date: reportDate })).some((item) => item.id === prescription.id));
    assert.ok(!(await pha.listPrescriptions({ date: '2026-06-01' })).some((item) => item.id === prescription.id));

    const auditCount = await prisma.coreAuditLog.count({ where: { actorId: actor.id, moduleCode: { in: ['PHA', 'BIL'] } } });
    assert.ok(auditCount >= 8, 'aksi farmasi dan billing harus tercatat pada audit log');
    console.log('PASS: PHA FEFO/stok/audit; BIL invoice/idempotensi pembayaran/pembayaran parsial-lunas/void/konkurensi.');
  } finally {
    try {
      if (!browserTarget(parsedDatabaseUrl) && !(process.env.EMR_DISPOSABLE_TEST === '1' && new URL(process.env.DATABASE_URL!).pathname === '/sim_klinik_emr_regression_test')) await cleanup();
    } finally {
      await prisma.$disconnect();
    }
  }
}

run().catch((error) => {
  console.error('FAIL: integration test PHA/BIL', error);
  process.exitCode = 1;
});
