import 'dotenv/config';
import * as crypto from 'crypto';
import { Prisma, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function hashPassword(raw: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(raw, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

async function main() {
  console.log('Mulai seeding data dummy SIM Klinik FKRTL...');

  const today = new Date();
  const dateOnly = new Date(`${today.toISOString().slice(0, 10)}T00:00:00.000Z`);

  // 1. Roles (01-CORE)
  const roleDefs = [
    { code: 'ADMIN', name: 'Administrator Sistem', description: 'Akses penuh sistem & konfigurasi' },
    { code: 'REGISTRATION', name: 'Petugas Pendaftaran / Admisi', description: 'Registrasi pasien, antrean & SEP' },
    { code: 'DOCTOR', name: 'Dokter Spesialis / Klinis', description: 'Pelayanan klinis, e-Resep & iCare' },
    { code: 'NURSE', name: 'Perawat / Triage', description: 'Tanda vital & asistensi poli' },
    { code: 'PHARMACY', name: 'Apoteker / Farmasi', description: 'Stok FEFO & penyerahan e-Resep' },
    { code: 'CASHIER', name: 'Kasir / Billing', description: 'Invoice & penerimaan pembayaran' },
    { code: 'MANAGEMENT', name: 'Manajemen / Direksi', description: 'Dashboard BI & laporan eksekutif' },
  ];

  const rolesByCode = new Map<string, { id: string }>();
  for (const r of roleDefs) {
    const upserted = await prisma.coreRole.upsert({
      where: { code: r.code },
      update: { name: r.name, description: r.description },
      create: { code: r.code, name: r.name, description: r.description, permissions: ['*'] },
    });
    rolesByCode.set(r.code, { id: upserted.id });
  }

  // 2. Clinic Units / Polyclinics (01-CORE)
  const unitDefs = [
    { code: 'UM', name: 'Poli Umum', unitType: 'OUTPATIENT', bpjsCode: '001' },
    { code: 'OBG', name: 'Poli Kebidanan & Kandungan', unitType: 'OUTPATIENT', bpjsCode: 'OBG' },
    { code: 'ANA', name: 'Poli Anak', unitType: 'OUTPATIENT', bpjsCode: 'ANA' },
    { code: 'SAR', name: 'Poli Saraf / Neurologi', unitType: 'OUTPATIENT', bpjsCode: 'SAR' },
    { code: 'INT', name: 'Poli Penyakit Dalam', unitType: 'OUTPATIENT', bpjsCode: 'INT' },
  ];

  const unitsByCode = new Map<string, { id: string; code: string; name: string }>();
  for (const u of unitDefs) {
    const upserted = await prisma.coreClinicUnit.upsert({
      where: { code: u.code },
      update: { name: u.name, unitType: u.unitType, bpjsCode: u.bpjsCode, isActive: true },
      create: {
        code: u.code,
        name: u.name,
        unitType: u.unitType,
        bpjsCode: u.bpjsCode,
        isActive: true,
      },
    });
    unitsByCode.set(u.code, { id: upserted.id, code: upserted.code, name: upserted.name });
  }

  // 3. Users (01-CORE) — password dummy untuk pengujian lokal: Klinik123!
  const defaultPassHash = hashPassword('Klinik123!');
  const userDefs = [
    {
      username: 'admin.faris',
      email: 'admin@farismedika.local',
      fullName: 'Admin Klinik Faris Medika',
      roleCode: 'ADMIN',
      sipNumber: null,
      ihsPractitionerId: null,
      bpjsDoctorCode: null,
    },
    {
      username: 'dr.farida.obg',
      email: 'dr.farida@farismedika.local',
      fullName: 'dr. Farida Mansyur, SpOG, M.Kes.',
      roleCode: 'DOCTOR',
      sipNumber: 'SIP-503/001/OBG/2026',
      ihsPractitionerId: 'N10000101',
      bpjsDoctorCode: 'DOC-OBG-01',
    },
    {
      username: 'dr.neuro.sar',
      email: 'dr.saraf@farismedika.local',
      fullName: 'dr. Hendra Wijaya, Sp.N',
      roleCode: 'DOCTOR',
      sipNumber: 'SIP-503/002/SAR/2026',
      ihsPractitionerId: 'N10000102',
      bpjsDoctorCode: 'DOC-SAR-01',
    },
    {
      username: 'apt.farmasi',
      email: 'farmasi@farismedika.local',
      fullName: 'Apt. Rina Kusuma, S.Farm',
      roleCode: 'PHARMACY',
      sipNumber: 'SIPA-503/010/APT/2026',
      ihsPractitionerId: null,
      bpjsDoctorCode: null,
    },
    {
      username: 'kasir.klinik',
      email: 'kasir@farismedika.local',
      fullName: 'Budi Santoso (Kasir)',
      roleCode: 'CASHIER',
      sipNumber: null,
      ihsPractitionerId: null,
      bpjsDoctorCode: null,
    },
    {
      username: 'direktur.bi',
      email: 'manajemen@farismedika.local',
      fullName: 'Direktur Operasional Klinik',
      roleCode: 'MANAGEMENT',
      sipNumber: null,
      ihsPractitionerId: null,
      bpjsDoctorCode: null,
    },
  ];

  const usersByUsername = new Map<string, { id: string; fullName: string }>();
  for (const usr of userDefs) {
    const role = rolesByCode.get(usr.roleCode)!;
    const upserted = await prisma.coreUser.upsert({
      where: { username: usr.username },
      update: {
        fullName: usr.fullName,
        roleId: role.id,
        sipNumber: usr.sipNumber,
        ihsPractitionerId: usr.ihsPractitionerId,
        bpjsDoctorCode: usr.bpjsDoctorCode,
        isActive: true,
        isDummy: true,
      },
      create: {
        username: usr.username,
        email: usr.email,
        fullName: usr.fullName,
        passwordHash: defaultPassHash,
        roleId: role.id,
        sipNumber: usr.sipNumber,
        ihsPractitionerId: usr.ihsPractitionerId,
        bpjsDoctorCode: usr.bpjsDoctorCode,
        isActive: true,
        isDummy: true,
      },
    });
    usersByUsername.set(usr.username, { id: upserted.id, fullName: upserted.fullName });
  }

  const adminUser = usersByUsername.get('admin.faris')!;
  const doctorObg = usersByUsername.get('dr.farida.obg')!;
  const doctorNeuro = usersByUsername.get('dr.neuro.sar')!;

  // 4. Patients & Identities (02-PAT)
  const patientDefs = [
    {
      mrn: 'RM-2026-0001',
      fullName: 'Siti Rahmawati',
      gender: 'FEMALE',
      birthDate: new Date('1992-05-14T00:00:00.000Z'),
      phone: '081280001001',
      addressLine: 'Jl. Boulevard BSD No. 12, Serpong, Tangerang',
      city: 'Tangerang',
      bloodType: 'O',
      rhesus: '+',
      allergiesNote: 'Tidak ada riwayat alergi obat',
      nik: '3674035405920001',
      bpjsCard: '0001000001001',
      ihs: 'IHS54059201',
    },
    {
      mrn: 'RM-2026-0002',
      fullName: 'Ahmad Fauzi',
      gender: 'MALE',
      birthDate: new Date('1984-11-22T00:00:00.000Z'),
      phone: '081280001002',
      addressLine: 'Jl. Kelapa Dua Raya No. 45, Tangerang',
      city: 'Tangerang',
      bloodType: 'A',
      rhesus: '+',
      allergiesNote: 'Amoxicillin (ruam ringan)',
      nik: '3603122211840002',
      bpjsCard: '0001000001002',
      ihs: 'IHS22118402',
    },
    {
      mrn: 'RM-2026-0003',
      fullName: 'Nadia Putri Lestari',
      gender: 'FEMALE',
      birthDate: new Date('2019-03-08T00:00:00.000Z'),
      phone: '081280001003',
      addressLine: 'Jl. Alam Sutera Utama No. 8, Tangerang',
      city: 'Tangerang',
      bloodType: 'B',
      rhesus: '+',
      allergiesNote: null,
      nik: '3674014803190003',
      bpjsCard: '0001000001003',
      ihs: 'IHS48031903',
    },
  ];

  const patientsByMrn = new Map<string, { id: string; fullName: string; mrn: string }>();
  for (const p of patientDefs) {
    const pat = await prisma.patPatient.upsert({
      where: { mrn: p.mrn },
      update: {
        fullName: p.fullName,
        phone: p.phone,
        addressLine: p.addressLine,
        city: p.city,
        allergiesNote: p.allergiesNote,
        isActive: true,
        isDummy: true,
      },
      create: {
        mrn: p.mrn,
        fullName: p.fullName,
        gender: p.gender,
        birthDate: p.birthDate,
        phone: p.phone,
        addressLine: p.addressLine,
        city: p.city,
        bloodType: p.bloodType,
        rhesus: p.rhesus,
        allergiesNote: p.allergiesNote,
        isActive: true,
        isDummy: true,
        createdBy: adminUser.id,
      },
    });
    patientsByMrn.set(p.mrn, { id: pat.id, fullName: pat.fullName, mrn: pat.mrn });

    await prisma.patPatientIdentity.upsert({
      where: { identityType_identityNumber: { identityType: 'NIK', identityNumber: p.nik } },
      update: { patientId: pat.id, isPrimary: true },
      create: {
        patientId: pat.id,
        identityType: 'NIK',
        identityNumber: p.nik,
        isPrimary: true,
      },
    });

    await prisma.patPatientIdentity.upsert({
      where: {
        identityType_identityNumber: { identityType: 'BPJS_CARD', identityNumber: p.bpjsCard },
      },
      update: { patientId: pat.id },
      create: {
        patientId: pat.id,
        identityType: 'BPJS_CARD',
        identityNumber: p.bpjsCard,
        isPrimary: false,
      },
    });

    await prisma.patPatientIdentity.upsert({
      where: {
        identityType_identityNumber: { identityType: 'SATUSEHAT_IHS', identityNumber: p.ihs },
      },
      update: { patientId: pat.id },
      create: {
        patientId: pat.id,
        identityType: 'SATUSEHAT_IHS',
        identityNumber: p.ihs,
        isPrimary: false,
        notes: 'Seeded IHS Number',
      },
    });
  }

  // 5. Medicines & FEFO Stock Batches (05-PHA)
  const medDefs = [
    {
      code: 'OBT-001',
      kfaCode: '93000101',
      name: 'Paracetamol 500 mg Tablet',
      genericName: 'Paracetamol',
      dosageForm: 'TABLET',
      strength: '500 mg',
      unit: 'TABLET',
      unitPrice: new Prisma.Decimal(1500),
      minStock: 50,
      batchNear: { batchNumber: 'BATCH-PCT-A1', daysToExp: 45, qty: 40, price: 900 },
      batchFar: { batchNumber: 'BATCH-PCT-A2', daysToExp: 240, qty: 180, price: 950 },
    },
    {
      code: 'OBT-002',
      kfaCode: '93000205',
      name: 'Asam Mefenamat 500 mg Kaplet',
      genericName: 'Mefenamic Acid',
      dosageForm: 'KAPLET',
      strength: '500 mg',
      unit: 'KAPLET',
      unitPrice: new Prisma.Decimal(2500),
      minStock: 30,
      batchNear: { batchNumber: 'BATCH-ASM-B1', daysToExp: 60, qty: 25, price: 1400 },
      batchFar: { batchNumber: 'BATCH-ASM-B2', daysToExp: 300, qty: 120, price: 1450 },
    },
    {
      code: 'OBT-003',
      kfaCode: '93000310',
      name: 'Asam Folat 400 mcg Tablet',
      genericName: 'Folic Acid',
      dosageForm: 'TABLET',
      strength: '400 mcg',
      unit: 'TABLET',
      unitPrice: new Prisma.Decimal(1200),
      minStock: 100,
      batchNear: { batchNumber: 'BATCH-FOL-C1', daysToExp: 90, qty: 35, price: 650 },
      batchFar: { batchNumber: 'BATCH-FOL-C2', daysToExp: 270, qty: 200, price: 700 },
    },
  ];

  const medsByCode = new Map<string, { id: string; name: string; unitPrice: Prisma.Decimal }>();
  for (const m of medDefs) {
    const med = await prisma.phaMedicine.upsert({
      where: { code: m.code },
      update: {
        name: m.name,
        genericName: m.genericName,
        unitPrice: m.unitPrice,
        minStock: m.minStock,
        isActive: true,
        isDummy: true,
      },
      create: {
        code: m.code,
        kfaCode: m.kfaCode,
        name: m.name,
        genericName: m.genericName,
        dosageForm: m.dosageForm,
        strength: m.strength,
        unit: m.unit,
        unitPrice: m.unitPrice,
        minStock: m.minStock,
        isFornas: true,
        isActive: true,
        isDummy: true,
      },
    });
    medsByCode.set(m.code, { id: med.id, name: med.name, unitPrice: med.unitPrice });

    const expNear = new Date(today.getTime() + m.batchNear.daysToExp * 86400000);
    const expFar = new Date(today.getTime() + m.batchFar.daysToExp * 86400000);

    await prisma.phaStockBatch.upsert({
      where: {
        medicineId_batchNumber: { medicineId: med.id, batchNumber: m.batchNear.batchNumber },
      },
      update: {
        expiredDate: expNear,
        remainingQty: m.batchNear.qty,
        purchasePrice: new Prisma.Decimal(m.batchNear.price),
      },
      create: {
        medicineId: med.id,
        batchNumber: m.batchNear.batchNumber,
        expiredDate: expNear,
        initialQty: m.batchNear.qty,
        remainingQty: m.batchNear.qty,
        purchasePrice: new Prisma.Decimal(m.batchNear.price),
      },
    });

    await prisma.phaStockBatch.upsert({
      where: {
        medicineId_batchNumber: { medicineId: med.id, batchNumber: m.batchFar.batchNumber },
      },
      update: {
        expiredDate: expFar,
        remainingQty: m.batchFar.qty,
        purchasePrice: new Prisma.Decimal(m.batchFar.price),
      },
      create: {
        medicineId: med.id,
        batchNumber: m.batchFar.batchNumber,
        expiredDate: expFar,
        initialQty: m.batchFar.qty,
        remainingQty: m.batchFar.qty,
        purchasePrice: new Prisma.Decimal(m.batchFar.price),
      },
    });
  }

  // 6. Registrations, Queues, Encounters, Diagnoses, Procedures & Prescriptions (03-REG, 04-CLN, 05-PHA)
  const p1 = patientsByMrn.get('RM-2026-0001')!;
  const p2 = patientsByMrn.get('RM-2026-0002')!;
  const p3 = patientsByMrn.get('RM-2026-0003')!;

  const obgUnit = unitsByCode.get('OBG')!;
  const sarUnit = unitsByCode.get('SAR')!;
  const anaUnit = unitsByCode.get('ANA')!;

  const reg1 = await prisma.regRegistration.upsert({
    where: { registrationNumber: 'REG-20261203-0001' },
    update: { status: 'COMPLETED', payerType: 'BPJS', bpjsSepNumber: '0001R0012612V000101' },
    create: {
      registrationNumber: 'REG-20261203-0001',
      patientId: p1.id,
      polyclinicId: obgUnit.id,
      practitionerId: doctorObg.id,
      registrationDate: dateOnly,
      visitType: 'CONTROL',
      careType: 'OUTPATIENT',
      payerType: 'BPJS',
      bpjsSepNumber: '0001R0012612V000101',
      chiefComplaint: 'Kontrol kehamilan trimester II',
      status: 'COMPLETED',
      isDummy: true,
      createdBy: adminUser.id,
    },
  });

  const reg2 = await prisma.regRegistration.upsert({
    where: { registrationNumber: 'REG-20261203-0002' },
    update: { status: 'IN_CONSULTATION', payerType: 'SELF_PAY' },
    create: {
      registrationNumber: 'REG-20261203-0002',
      patientId: p2.id,
      polyclinicId: sarUnit.id,
      practitionerId: doctorNeuro.id,
      registrationDate: dateOnly,
      visitType: 'NEW_VISIT',
      careType: 'OUTPATIENT',
      payerType: 'SELF_PAY',
      chiefComplaint: 'Nyeri kepala berdenyut sejak 3 hari',
      status: 'IN_CONSULTATION',
      isDummy: true,
      createdBy: adminUser.id,
    },
  });

  const reg3 = await prisma.regRegistration.upsert({
    where: { registrationNumber: 'REG-20261203-0003' },
    update: { status: 'REGISTERED', payerType: 'BPJS' },
    create: {
      registrationNumber: 'REG-20261203-0003',
      patientId: p3.id,
      polyclinicId: anaUnit.id,
      practitionerId: doctorObg.id,
      registrationDate: dateOnly,
      visitType: 'NEW_VISIT',
      careType: 'OUTPATIENT',
      payerType: 'BPJS',
      chiefComplaint: 'Demam ringan dan batuk 2 hari',
      status: 'REGISTERED',
      isDummy: true,
      createdBy: adminUser.id,
    },
  });

  await prisma.regQueue.upsert({
    where: { registrationId: reg1.id },
    update: { status: 'DONE' },
    create: {
      registrationId: reg1.id,
      polyclinicId: obgUnit.id,
      queueDate: dateOnly,
      queueNumber: 1,
      displayNumber: 'OBG-001',
      status: 'DONE',
    },
  });

  await prisma.regQueue.upsert({
    where: { registrationId: reg2.id },
    update: { status: 'SERVING' },
    create: {
      registrationId: reg2.id,
      polyclinicId: sarUnit.id,
      queueDate: dateOnly,
      queueNumber: 1,
      displayNumber: 'SAR-001',
      status: 'SERVING',
    },
  });

  await prisma.regQueue.upsert({
    where: { registrationId: reg3.id },
    update: { status: 'WAITING' },
    create: {
      registrationId: reg3.id,
      polyclinicId: anaUnit.id,
      queueDate: dateOnly,
      queueNumber: 1,
      displayNumber: 'ANA-001',
      status: 'WAITING',
    },
  });

  const enc1 = await prisma.clnEncounter.upsert({
    where: { registrationId: reg1.id },
    update: { status: 'SIGNED' },
    create: {
      encounterNumber: 'ENC-20261203-0001',
      registrationId: reg1.id,
      practitionerId: doctorObg.id,
      status: 'SIGNED',
      subjective: 'Ibu hamil G2P1A0 usia kehamilan 22 minggu, gerakan janin aktif.',
      objective: 'TD 118/76 mmHg, Nadi 80x/m, TFU sesuai usia kehamilan, DJJ 144x/m.',
      assessment: 'Kehamilan intrauterin normal trimester II',
      plan: 'Suplementasi asam folat & kontrol rutin 4 minggu',
      signedAt: today,
      signedBy: doctorObg.id,
      isDummy: true,
      createdBy: doctorObg.id,
    },
  });

  const enc2 = await prisma.clnEncounter.upsert({
    where: { registrationId: reg2.id },
    update: { status: 'SIGNED' },
    create: {
      encounterNumber: 'ENC-20261203-0002',
      registrationId: reg2.id,
      practitionerId: doctorNeuro.id,
      status: 'SIGNED',
      subjective: 'Nyeri kepala sebelah kiri, fotofobia ringan, tidak mual muntah.',
      objective: 'TD 130/84 mmHg, Nadi 84x/m, GCS 15, saraf kranial dbn.',
      assessment: 'Migraine tanpa aura',
      plan: 'Analgesik simptomatik & edukasi pola tidur',
      signedAt: today,
      signedBy: doctorNeuro.id,
      isDummy: true,
      createdBy: doctorNeuro.id,
    },
  });

  const existingDiag1 = await prisma.clnDiagnosis.findFirst({
    where: { encounterId: enc1.id, icd10Code: 'Z34.8' },
  });
  if (!existingDiag1) {
    await prisma.clnDiagnosis.create({
      data: {
        encounterId: enc1.id,
        icd10Code: 'Z34.8',
        icd10Name: 'Supervision of other normal pregnancy',
        diagnosisType: 'PRIMARY',
      },
    });
  }

  const existingDiag2 = await prisma.clnDiagnosis.findFirst({
    where: { encounterId: enc2.id, icd10Code: 'G43.0' },
  });
  if (!existingDiag2) {
    await prisma.clnDiagnosis.create({
      data: {
        encounterId: enc2.id,
        icd10Code: 'G43.0',
        icd10Name: 'Migraine without aura [common migraine]',
        diagnosisType: 'PRIMARY',
      },
    });
  }

  const existingProc2 = await prisma.clnProcedure.findFirst({
    where: { encounterId: enc2.id, procedureName: 'Konsultasi Neurologi Spesialis' },
  });
  if (!existingProc2) {
    await prisma.clnProcedure.create({
      data: {
        encounterId: enc2.id,
        icd9cmCode: '89.03',
        procedureName: 'Konsultasi Neurologi Spesialis',
        quantity: 1,
        unitPrice: new Prisma.Decimal(150000),
      },
    });
  }

  const folat = medsByCode.get('OBT-003')!;
  const pct = medsByCode.get('OBT-001')!;

  await prisma.phaPrescription.upsert({
    where: { prescriptionNumber: 'RX-20261203-0001' },
    update: { status: 'DISPENSED', dispensedAt: today, dispensedBy: adminUser.id },
    create: {
      prescriptionNumber: 'RX-20261203-0001',
      encounterId: enc1.id,
      prescriberId: doctorObg.id,
      status: 'DISPENSED',
      dispensedAt: today,
      dispensedBy: adminUser.id,
      isDummy: true,
      items: {
        create: [
          {
            medicineId: folat.id,
            quantity: 30,
            dispensedQty: 30,
            dosageSigna: '1x1 tablet sehari sesudah makan',
            route: 'ORAL',
            unitPrice: folat.unitPrice,
            subtotal: new Prisma.Decimal(Number(folat.unitPrice) * 30),
          },
        ],
      },
    },
  });

  await prisma.phaPrescription.upsert({
    where: { prescriptionNumber: 'RX-20261203-0002' },
    update: { status: 'ORDERED' },
    create: {
      prescriptionNumber: 'RX-20261203-0002',
      encounterId: enc2.id,
      prescriberId: doctorNeuro.id,
      status: 'ORDERED',
      isDummy: true,
      items: {
        create: [
          {
            medicineId: pct.id,
            quantity: 10,
            dispensedQty: 0,
            dosageSigna: '3x1 tablet bila nyeri (maks 4x1)',
            route: 'ORAL',
            unitPrice: pct.unitPrice,
            subtotal: new Prisma.Decimal(Number(pct.unitPrice) * 10),
          },
        ],
      },
    },
  });

  // 7. Billing Invoice & Payment (06-BIL)
  const inv1 = await prisma.bilInvoice.upsert({
    where: { registrationId: reg1.id },
    update: {
      totalAmount: new Prisma.Decimal(61000),
      paidAmount: new Prisma.Decimal(61000),
      remainingAmount: new Prisma.Decimal(0),
      status: 'PAID',
    },
    create: {
      invoiceNumber: 'INV-20261203-0001',
      registrationId: reg1.id,
      payerType: 'BPJS',
      subtotalAmount: new Prisma.Decimal(61000),
      discountAmount: new Prisma.Decimal(0),
      taxAmount: new Prisma.Decimal(0),
      totalAmount: new Prisma.Decimal(61000),
      paidAmount: new Prisma.Decimal(61000),
      remainingAmount: new Prisma.Decimal(0),
      status: 'PAID',
      isDummy: true,
      items: {
        create: [
          {
            itemCategory: 'REGISTRATION',
            description: 'Biaya Administrasi Registrasi',
            quantity: 1,
            unitPrice: new Prisma.Decimal(25000),
            subtotal: new Prisma.Decimal(25000),
          },
          {
            itemCategory: 'PHARMACY',
            description: 'Asam Folat 400 mcg Tablet (30)',
            quantity: 30,
            unitPrice: new Prisma.Decimal(1200),
            subtotal: new Prisma.Decimal(36000),
          },
        ],
      },
    },
  });

  await prisma.bilPayment.upsert({
    where: { receiptNumber: 'RCP-20261203-0001' },
    update: { amount: new Prisma.Decimal(61000) },
    create: {
      receiptNumber: 'RCP-20261203-0001',
      invoiceId: inv1.id,
      paymentMethod: 'BPJS_CLAIM',
      amount: new Prisma.Decimal(61000),
      referenceNumber: 'SEP-0001R0012612V000101',
      receivedBy: adminUser.id,
    },
  });

  // 8. BPJS SEP & Bridge Log (07-INT-BPJS)
  await prisma.bpjsSepRecord.upsert({
    where: { sepNumber: '0001R0012612V000101' },
    update: { status: 'ACTIVE' },
    create: {
      sepNumber: '0001R0012612V000101',
      registrationId: reg1.id,
      noKartu: '0001000001001',
      nik: '3674035405920001',
      pesertaNama: p1.fullName,
      hakKelas: 'KELAS_2',
      jenisPelayanan: 'RJTL',
      poliTujuan: 'OBG',
      diagAwal: 'Z34.8',
      sepDate: dateOnly,
      status: 'ACTIVE',
      bridgeMode: 'SANDBOX_MOCK',
      createdBy: adminUser.id,
    },
  });

  await prisma.bpjsBridgeLog.create({
    data: {
      serviceType: 'VCLAIM',
      endpointPath: '/SEP/2.0/insert',
      httpMethod: 'POST',
      bridgeMode: 'SANDBOX_MOCK',
      isSuccess: true,
      responseCode: '200',
      responseMessage: 'SEP Terbit (Seed)',
      durationMs: 42,
      actorId: adminUser.id,
    },
  });

  // 9. SATUSEHAT FHIR Sync Log (08-INT-SS)
  const existingSs = await prisma.satusehatResourceSync.findFirst({
    where: { localRefCode: 'ENC-20261203-0001' },
  });
  if (!existingSs) {
    await prisma.satusehatResourceSync.create({
      data: {
        resourceType: 'Encounter',
        localEntityId: enc1.id,
        localRefCode: 'ENC-20261203-0001',
        fhirResourceId: 'Encounter/SS-ENC-20261203-0001',
        ihsNumber: 'IHS54059201',
        syncStatus: 'SYNCED',
        createdBy: adminUser.id,
      },
    });
  }

  console.log('Seeding selesai! IDs uji coba:');
  console.log('  Registration 1 (BPJS/SEP/Invoice PAID):', reg1.id);
  console.log('  Registration 2 (SELF_PAY / e-Resep ORDERED):', reg2.id);
  console.log('  Registration 3 (BPJS / Waiting):', reg3.id);
  console.log('  Encounter 1 (SIGNED):', enc1.id);
  console.log('  Encounter 2 (SIGNED):', enc2.id);
}

main()
  .catch((e) => {
    console.error('Error seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
