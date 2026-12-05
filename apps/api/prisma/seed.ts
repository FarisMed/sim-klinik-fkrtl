import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

class SeedConfigurationError extends Error {}

function getInitialAdminCredentials() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new SeedConfigurationError('ADMIN_EMAIL must be configured with a valid email address before seeding.');
  }
  if (!password || password.trim().length < 16) {
    throw new SeedConfigurationError('ADMIN_PASSWORD must be configured with at least 16 non-whitespace characters before seeding.');
  }

  return { email, password };
}

async function main() {
  // Validate before making any database changes. Use the email as the initial username
  // so the configured address can also be used on the existing username login form.
  const adminCredentials = getInitialAdminCredentials();
  const doctorEmail = process.env.OBGYN_DOCTOR_EMAIL?.trim().toLowerCase();
  const doctorPassword = process.env.OBGYN_DOCTOR_PASSWORD;
  const doctorName = process.env.OBGYN_DOCTOR_NAME?.trim();
  const provisionDoctor = Boolean(doctorEmail || doctorPassword || doctorName);
  if (provisionDoctor && (
    !doctorEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(doctorEmail) ||
    doctorEmail === adminCredentials.email || !doctorName ||
    !doctorPassword || doctorPassword.trim().length < 16
  )) {
    throw new SeedConfigurationError('Set OBGYN_DOCTOR_EMAIL, OBGYN_DOCTOR_NAME and a distinct OBGYN_DOCTOR_PASSWORD of at least 16 characters.');
  }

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
    { code: 'POLI-OBGYN', name: 'Poli Kebidanan dan Kandungan', unitType: 'POLYCLINIC', bpjsCode: null },
    { code: 'FAR-UTAMA', name: 'Instalasi Farmasi Utama', unitType: 'SUPPORT', bpjsCode: null },
    { code: 'KASIR-UTAMA', name: 'Kasir Utama', unitType: 'ADMIN', bpjsCode: null },
  ];

  const unitMap = new Map<string, string>();
  for (const u of units) {
    const upserted = await prisma.coreClinicUnit.upsert({
      where: { code: u.code },
      update: u.code === 'POLI-OBGYN' ? {} : { name: u.name, unitType: u.unitType, bpjsCode: u.bpjsCode, isActive: true },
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
  if (!adminRoleId) {
    throw new Error('Role ADMIN gagal diinisialisasi');
  }

  // Retire the previously shipped, publicly known demo administrator.
  await prisma.coreUser.updateMany({
    where: { username: 'admin.dummy' },
    data: { isActive: false, isDummy: true },
  });

  const adminUser = await prisma.coreUser.upsert({
    where: { username: adminCredentials.email },
    update: { isActive: true, isDummy: false, roleId: adminRoleId },
    create: {
      username: adminCredentials.email,
      email: adminCredentials.email,
      fullName: 'Administrator Klinik',
      passwordHash: await bcrypt.hash(adminCredentials.password, 10),
      roleId: adminRoleId,
      isActive: true,
      isDummy: false,
    },
  });

  // Retire the old demo clinician whose password was also shipped in the seed.
  await prisma.coreUser.updateMany({
    where: { username: 'dr.dummy' },
    data: { isActive: false, isDummy: true },
  });

  if (doctorEmail && doctorPassword && doctorName) {
    const doctorRoleId = roleMap.get('DOCTOR')!;
    const existing = await prisma.coreUser.findUnique({ where: { username: doctorEmail } });
    if (existing && existing.roleId !== doctorRoleId) {
      throw new SeedConfigurationError('OBGYN_DOCTOR_EMAIL is already assigned to a non-doctor account.');
    }
    if (!existing) {
      await prisma.coreUser.create({
        data: {
          username: doctorEmail,
          email: doctorEmail,
          fullName: doctorName,
          passwordHash: await bcrypt.hash(doctorPassword, 10),
          roleId: doctorRoleId,
          isDummy: false,
        },
      });
    }
  }

  const dummyPatient = await prisma.patPatient.upsert({
    where: { mrn: 'RM-000001' },
    update: {},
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

  const obgynId = unitMap.get('POLI-OBGYN');
  if (obgynId && dummyPatient.isDummy && dummyPatient.fullName === 'Siti Dummy Rahayu') {
    await prisma.regRegistration.upsert({
      where: { registrationNumber: 'REG-20261203-0001' },
      update: {},
      create: {
        registrationNumber: 'REG-20261203-0001',
        patientId: dummyPatient.id,
        polyclinicId: obgynId,
        registrationDate: new Date('2026-12-03T00:00:00.000Z'),
        visitType: 'NEW_VISIT',
        careType: 'OUTPATIENT',
        payerType: 'SELF_PAY',
        chiefComplaint: 'Kontrol kehamilan (dummy)',
        status: 'REGISTERED',
        isDummy: true,
        createdBy: adminUser.id,
        updatedBy: adminUser.id,
        queue: {
          create: {
            polyclinicId: obgynId,
            queueDate: new Date('2026-12-03T00:00:00.000Z'),
            queueNumber: 1,
            displayNumber: 'OBGY-001',
            status: 'WAITING',
          },
        },
      },
    });
  }

  console.log('Prisma seed selesai dengan sukses.');
}

main()
  .catch((err: unknown) => {
    // Avoid logging exception details from database/client libraries during provisioning.
    console.error(
      err instanceof SeedConfigurationError
        ? err.message
        : 'Gagal menjalankan Prisma seed. Periksa konfigurasi dan koneksi database.',
    );
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
