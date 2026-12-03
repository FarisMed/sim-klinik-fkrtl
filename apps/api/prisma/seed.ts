import { PrismaClient } from '@prisma/client';
import * as crypto from 'crypto';

const prisma = new PrismaClient();

function hashDummyPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

async function main() {
  const roles = [
    { code: 'ADMIN', name: 'Administrator Sistem', description: 'Akses penuh konfigurasi & master data' },
    { code: 'REGISTRATION', name: 'Petugas Pendaftaran', description: 'Master pasien, registrasi & antrean' },
    { code: 'DOCTOR', name: 'Dokter Klinis', description: 'Pelayanan RME SOAP, diagnosis & tanda tangan' },
    { code: 'NURSE', name: 'Perawat Klinis', description: 'Triase, TTV & pendampingan layanan' },
    { code: 'PHARMACY', name: 'Petugas Farmasi', description: 'Pelayanan resep & stok obat' },
    { code: 'CASHIER', name: 'Kasir / Billing', description: 'Penagihan & pembayaran pasien' },
    { code: 'MANAGEMENT', name: 'Manajemen Klinik', description: 'Monitoring & audit log' },
  ];

  const roleMap = new Map<string, string>();
  for (const r of roles) {
    const upserted = await prisma.coreRole.upsert({
      where: { code: r.code },
      update: { name: r.name, description: r.description },
      create: {
        code: r.code,
        name: r.name,
        description: r.description,
        permissions: [],
      },
    });
    roleMap.set(r.code, upserted.id);
  }

  const units = [
    { code: 'POLI-UM', name: 'Poli Umum', unitType: 'POLYCLINIC', bpjsCode: '001' },
    { code: 'POLI-IG', name: 'Poli Kesehatan Ibu & Anak', unitType: 'POLYCLINIC', bpjsCode: '002' },
    { code: 'POLI-PD', name: 'Poli Penyakit Dalam', unitType: 'POLYCLINIC', bpjsCode: '003' },
    { code: 'FAR-UTAMA', name: 'Instalasi Farmasi Utama', unitType: 'SUPPORT', bpjsCode: null },
    { code: 'KASIR-UTAMA', name: 'Kasir Utama', unitType: 'ADMIN', bpjsCode: null },
  ];

  const unitMap = new Map<string, string>();
  for (const u of units) {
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
    unitMap.set(u.code, upserted.id);
  }

  const adminRoleId = roleMap.get('ADMIN');
  const doctorRoleId = roleMap.get('DOCTOR');
  if (!adminRoleId) {
    throw new Error('Role ADMIN gagal diinisialisasi');
  }

  const adminUser = await prisma.coreUser.upsert({
    where: { username: 'admin.dummy' },
    update: { isActive: true, isDummy: true },
    create: {
      username: 'admin.dummy',
      email: 'admin.dummy@klinik-fkrtl.local',
      fullName: 'Administrator Dummy Klinik',
      passwordHash: hashDummyPassword('AdminKlinik123!'),
      roleId: adminRoleId,
      isActive: true,
      isDummy: true,
    },
  });

  if (doctorRoleId) {
    await prisma.coreUser.upsert({
      where: { username: 'dr.dummy' },
      update: { isActive: true, isDummy: true },
      create: {
        username: 'dr.dummy',
        email: 'dr.dummy@klinik-fkrtl.local',
        fullName: 'dr. Budi Dummy, Sp.PD',
        passwordHash: hashDummyPassword('DokterKlinik123!'),
        roleId: doctorRoleId,
        sipNumber: 'SIP-DUMMY-001',
        isActive: true,
        isDummy: true,
      },
    });
  }

  const dummyPatient = await prisma.patPatient.upsert({
    where: { mrn: 'RM-000001' },
    update: { fullName: 'Siti Dummy Rahayu', isActive: true, isDummy: true },
    create: {
      mrn: 'RM-000001',
      fullName: 'Siti Dummy Rahayu',
      gender: 'FEMALE',
      birthDate: new Date('1995-05-15T00:00:00.000Z'),
      phone: '081200000001',
      city: 'Bandung',
      bloodType: 'O',
      rhesus: 'POSITIVE',
      allergiesNote: 'Alergi Amoxicillin (dummy)',
      isActive: true,
      isDummy: true,
      createdBy: adminUser.id,
      updatedBy: adminUser.id,
      identities: {
        create: [
          {
            identityType: 'NIK',
            identityNumber: '3273000000000001',
            isPrimary: true,
            notes: 'Data dummy seeding',
          },
          {
            identityType: 'BPJS_CARD',
            identityNumber: '0001000000001',
            isPrimary: false,
            notes: 'Data dummy BPJS',
          },
        ],
      },
    },
  });

  const poliUmId = unitMap.get('POLI-UM');
  if (poliUmId) {
    await prisma.regRegistration.upsert({
      where: { registrationNumber: 'REG-20261203-0001' },
      update: { chiefComplaint: 'Kontrol rutin & batuk pilek ringan (dummy)' },
      create: {
        registrationNumber: 'REG-20261203-0001',
        patientId: dummyPatient.id,
        polyclinicId: poliUmId,
        registrationDate: new Date('2026-12-03T00:00:00.000Z'),
        visitType: 'NEW_VISIT',
        careType: 'OUTPATIENT',
        payerType: 'SELF_PAY',
        chiefComplaint: 'Kontrol rutin & batuk pilek ringan (dummy)',
        status: 'REGISTERED',
        isDummy: true,
        createdBy: adminUser.id,
        updatedBy: adminUser.id,
        queue: {
          create: {
            polyclinicId: poliUmId,
            queueDate: new Date('2026-12-03T00:00:00.000Z'),
            queueNumber: 1,
            displayNumber: 'UM-001',
            status: 'WAITING',
          },
        },
      },
    });
  }

  console.log('Prisma seed selesai dengan sukses.');
}

main()
  .catch((err) => {
    console.error('Gagal menjalankan Prisma seed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
