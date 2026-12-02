import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding initial CORE data (dummy)...');

  const roles = [
    { code: 'ADMIN', name: 'Administrator Sistem', description: 'Kelola pengguna, peran, dan master data klinik' },
    { code: 'REGISTRATION', name: 'Petugas Pendaftaran / Admisi', description: 'Kelola data pasien, registrasi, dan antrean' },
    { code: 'DOCTOR', name: 'Dokter Pemeriksa', description: 'Pelayanan klinis dan resep elektronik' },
    { code: 'NURSE', name: 'Perawat / Bidan', description: 'Skrining awal dan asuhan keperawatan' },
    { code: 'PHARMACY', name: 'Petugas Farmasi / Apoteker', description: 'Pelayanan resep dan stok obat' },
    { code: 'CASHIER', name: 'Kasir / Billing', description: 'Penagihan dan pembayaran pasien' },
    { code: 'MANAGEMENT', name: 'Manajemen Klinik', description: 'Pantauan laporan operasional dan BI' },
  ];

  for (const r of roles) {
    await prisma.coreRole.upsert({
      where: { code: r.code },
      update: { name: r.name, description: r.description },
      create: { code: r.code, name: r.name, description: r.description, permissions: [] },
    });
  }

  const units = [
    { code: 'POLI-UM', name: 'Poli Umum', unitType: 'POLYCLINIC', bpjsCode: 'UMU' },
    { code: 'POLI-IG', name: 'Poli Gigi & Mulut', unitType: 'POLYCLINIC', bpjsCode: 'GIG' },
    { code: 'POLI-PD', name: 'Poli Penyakit Dalam', unitType: 'POLYCLINIC', bpjsCode: 'INT' },
    { code: 'FAR-UTAMA', name: 'Instalasi Farmasi Utama', unitType: 'SUPPORT', bpjsCode: null },
    { code: 'KASIR-UTAMA', name: 'Kasir Utama', unitType: 'ADMIN', bpjsCode: null },
  ];

  for (const u of units) {
    await prisma.coreClinicUnit.upsert({
      where: { code: u.code },
      update: { name: u.name, unitType: u.unitType, bpjsCode: u.bpjsCode },
      create: u,
    });
  }

  const adminRole = await prisma.coreRole.findUniqueOrThrow({ where: { code: 'ADMIN' } });
  const passwordHash = await bcrypt.hash('AdminKlinik123!', 10);

  const adminUser = await prisma.coreUser.upsert({
    where: { username: 'admin.dummy' },
    update: {},
    create: {
      username: 'admin.dummy',
      email: 'admin.dummy@klinik-fkrtl.local',
      fullName: 'Administrator Dummy Klinik',
      passwordHash,
      roleId: adminRole.id,
      isActive: true,
      isDummy: true,
    },
  });

  await prisma.coreAuditLog.create({
    data: {
      actorId: adminUser.id,
      moduleCode: 'CORE',
      action: 'SEED_INIT',
      entityType: 'CoreUser',
      entityId: adminUser.id,
      metadata: { note: 'Initial dummy seed executed' },
    },
  });

  console.log('Seed completed. Default dummy login: admin.dummy / AdminKlinik123!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
