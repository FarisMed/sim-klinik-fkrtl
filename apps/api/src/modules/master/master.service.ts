import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AuditService } from '../core/audit.service';
import { RegService } from '../reg/reg.service';
import { PrismaService } from '../../prisma/prisma.service';
import { accountRoles, catalogs, professions, type Field } from './master-catalogs';

type Actor = { id: string; ip?: string };
type CatalogKey = keyof typeof catalogs;
type Value = string | number;

const accountSelect = {
  id: true, username: true, fullName: true, isActive: true, isDummy: true, updatedAt: true,
  role: { select: { code: true, name: true } },
} satisfies Prisma.CoreUserSelect;
const unitTypes = ['POLYCLINIC', 'SUPPORT', 'ADMIN', 'EMERGENCY', 'LAB', 'RADIOLOGY', 'PHARMACY', 'WAREHOUSE', 'INPATIENT'];
const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function plain(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || !value || Array.isArray(value)) throw new BadRequestException('Format data pengaturan tidak valid.');
  return value as Record<string, unknown>;
}

function onlyKeys(body: Record<string, unknown>, keys: string[]) {
  if (Object.keys(body).some((key) => !keys.includes(key))) throw new BadRequestException('Ada field pengaturan yang tidak dikenal.');
}

function string(value: unknown, label: string, max: number, required = false) {
  if (value === undefined || value === null || value === '') {
    if (required) throw new BadRequestException(label + ' wajib diisi.');
    return null;
  }
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) {
    throw new BadRequestException(label + ' tidak valid.');
  }
  return value.trim() || null;
}

function oneOf(value: unknown, label: string, options: readonly string[]) {
  const result = string(value, label, 80, true)!;
  if (!options.includes(result)) throw new BadRequestException(label + ' tidak dikenal.');
  return result;
}

function bool(value: unknown, fallback: boolean) {
  if (value === undefined) return fallback;
  if (typeof value !== 'boolean') throw new BadRequestException('Status harus berupa nilai aktif atau nonaktif.');
  return value;
}

function calendarDate(value: string, label: string) {
  const date = new Date(value + 'T00:00:00.000Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new BadRequestException(label + ' harus berupa tanggal kalender.');
  }
  return date;
}

function revision(value: unknown) {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) {
    throw new BadRequestException('Versi lama diperlukan untuk memperbarui pengaturan.');
  }
  return new Date(value);
}

function findCatalog(catalog: string) {
  if (!Object.hasOwn(catalogs, catalog)) throw new NotFoundException('Kelompok master tidak ditemukan.');
  return catalogs[catalog as CatalogKey] as { label: string; single?: boolean; fields: Field[] };
}

function logo(value: string) {
  const match = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) throw new BadRequestException('Logo harus berupa gambar PNG atau JPEG.');
  const bytes = Buffer.from(match[2], 'base64');
  const magic = match[1] === 'png' ? '89504e470d0a1a0a' : 'ffd8ff';
  if (bytes.length > 64 * 1024 || !bytes.toString('hex', 0, magic.length / 2).startsWith(magic)) {
    throw new BadRequestException('Format logo tidak valid atau lebih besar dari 64 KB.');
  }
}

@Injectable()
export class MasterService {
  constructor(private readonly db: PrismaService, private readonly audit: AuditService, private readonly registration: RegService) {}

  schema() {
    return { catalogs, accountRoles, professions, unitTypes };
  }

  private async writeAudit(tx: Prisma.TransactionClient, actor: Actor, action: string, entityType: string, entityId: string) {
    await this.audit.record({ actorId: actor.id, ipAddress: actor.ip, moduleCode: 'CORE', action, entityType, entityId }, tx);
  }

  private async unique<T>(operation: () => Promise<T>) {
    try { return await operation(); }
    catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new ConflictException('Data sudah berubah. Muat ulang sebelum menyimpan.');
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Kode, identitas, atau akun sudah terdaftar.');
      }
      throw error;
    }
  }

  private async reference(tx: Prisma.TransactionClient, field: Field, id: string) {
    const ref = field.ref;
    if (!ref) return;
    let exists: { id: string } | null;
    const select = { id: true };
    if (ref === 'units') exists = await tx.coreClinicUnit.findFirst({ where: { id, isActive: true }, select });
    else if (ref === 'doctors' || ref === 'users') exists = await tx.coreUser.findFirst({
      where: { id, isActive: true, ...(ref === 'doctors' ? { role: { code: 'DOCTOR' } } : {}) }, select,
    });
    else if (ref === 'medicines') exists = await tx.phaMedicine.findFirst({ where: { id, isActive: true }, select });
    else exists = await tx.coreMasterRecord.findFirst({ where: { id, catalog: ref, isActive: true }, select });
    if (!exists) throw new BadRequestException(field.label + ' tidak ditemukan atau nonaktif.');
  }

  private async details(tx: Prisma.TransactionClient, catalog: string, input: unknown, validateReferences: boolean) {
    const fields = findCatalog(catalog).fields;
    const data = plain(input);
    onlyKeys(data, fields.map(({ key }) => key));
    const result: Record<string, Value> = {};

    for (const field of fields) {
      const value = data[field.key];
      if (field.type === 'number' && value !== null && value !== undefined && value !== '') {
        if (typeof value !== 'number' || !Number.isFinite(value) || (field.integer && !Number.isInteger(value)) ||
            value < (field.min ?? 0) || value > (field.max ?? 1_000_000_000)) {
          throw new BadRequestException(field.label + ' di luar batas yang diizinkan.');
        }
        result[field.key] = value;
        continue;
      }
      const entered = string(value, field.label, field.type === 'file' ? 90_000 : (field.max ?? 160), field.required);
      if (!entered) continue;
      if (field.options && !field.options.includes(entered)) throw new BadRequestException(field.label + ' tidak dikenal.');
      if (field.type === 'date') calendarDate(entered, field.label);
      if (field.type === 'time' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(entered)) throw new BadRequestException(field.label + ' tidak valid.');
      if (field.type === 'file') logo(entered);
      if (validateReferences) await this.reference(tx, field, entered);
      result[field.key] = entered;
    }

    for (const [a, b] of [['startsAt', 'endsAt'], ['effectiveFrom', 'effectiveUntil'], ['ageMinDays', 'ageMaxDays']]) {
      if (result[a] !== undefined && result[b] !== undefined && result[a] > result[b]) {
        throw new BadRequestException('Batas akhir harus sama dengan atau setelah batas awal.');
      }
    }
    if (catalog === 'practice') {
      if (result.startsAt === result.endsAt) throw new BadRequestException('Jam selesai harus sesudah jam mulai.');
      if (!await tx.coreClinicUnit.findFirst({ where: { id: String(result.unitId), unitType: 'POLYCLINIC' }, select: { id: true } })) {
        throw new BadRequestException('Jadwal dokter memerlukan unit poliklinik.');
      }
    }
    if (validateReferences && catalog === 'referenceRanges' && !await tx.coreMasterRecord.findFirst({
      where: { catalog: 'examinations', code: String(result.examCode).toUpperCase(), isActive: true }, select: { id: true },
    })) throw new BadRequestException('Kode pemeriksaan aktif diperlukan.');
    return result;
  }

  async list(catalog: string, query?: string, page = 1) {
    findCatalog(catalog);
    const q = string(query, 'Pencarian', 100);
    const where: Prisma.CoreMasterRecordWhereInput = {
      catalog, ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { code: { contains: q, mode: 'insensitive' } }] } : {}),
    };
    const take = 50;
    const [rows, total] = await this.db.$transaction([
      this.db.coreMasterRecord.findMany({ where, orderBy: [{ name: 'asc' }, { id: 'asc' }], take, skip: (page - 1) * take }),
      this.db.coreMasterRecord.count({ where }),
    ]);
    return { rows, total, page, take };
  }

  async save(catalog: string, body: unknown, actor: Actor, id?: string) {
    const spec = findCatalog(catalog);
    const data = plain(body);
    onlyKeys(data, ['code', 'name', 'details', 'updatedAt', 'isActive']);
    const code = spec.single ? 'PROFILE' : string(data.code, 'Kode', 64, true)!.toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9 ._/-]*$/.test(code)) throw new BadRequestException('Format kode master tidak valid.');
    const name = string(data.name, 'Nama', 160, true)!;
    return this.unique(() => this.db.$transaction(async (tx) => {
      const isActive = bool(data.isActive, true);
      const details = await this.details(tx, catalog, data.details, !id || isActive);
      if (!id) {
        const row = await tx.coreMasterRecord.create({ data: { catalog, code, name, details, isActive } });
        await this.writeAudit(tx, actor, 'MASTER_CREATE', 'CoreMasterRecord', row.id);
        return row;
      }
      const updated = await tx.coreMasterRecord.updateMany({
        where: { id, catalog, code, updatedAt: revision(data.updatedAt) }, data: { name, details, isActive },
      });
      if (!updated.count) throw new ConflictException('Data sudah berubah. Muat ulang sebelum menyimpan.');
      await this.writeAudit(tx, actor, isActive ? 'MASTER_UPDATE' : 'MASTER_DEACTIVATE', 'CoreMasterRecord', id);
      return tx.coreMasterRecord.findUniqueOrThrow({ where: { id } });
    }));
  }

  async publishSession(id: string, body: unknown, actor: Actor) {
    const payload = plain(body);
    onlyKeys(payload, ['sessionDate']);
    const sessionDate = string(payload.sessionDate, 'Tanggal sesi', 10, true)!;
    const day = calendarDate(sessionDate, 'Tanggal sesi');
    const row = await this.db.coreMasterRecord.findFirst({ where: { id, catalog: 'practice', isActive: true } });
    if (!row) throw new NotFoundException('Jadwal praktik aktif tidak ditemukan.');
    const details = plain(row.details);
    if (details.day !== dayNames[day.getUTCDay()] || sessionDate < String(details.effectiveFrom) ||
      (details.effectiveUntil && sessionDate > String(details.effectiveUntil))) {
      throw new BadRequestException('Tanggal di luar hari atau masa berlaku jadwal.');
    }
    return this.registration.createClinicSession({
      sessionDate, polyclinicId: String(details.unitId), practitionerId: String(details.doctorId),
      startsAt: String(details.startsAt), endsAt: String(details.endsAt), capacity: Number(details.capacity),
    }, actor.id, actor.ip);
  }

  async printProfile() {
    const row = await this.db.coreMasterRecord.findUnique({ where: { catalog_code: { catalog: 'profile', code: 'PROFILE' } } });
    if (!row?.isActive) return null;
    const data = plain(row.details);
    return { name: row.name, address: data.address, logo: data.logo };
  }

  async options() {
    const [units, users, refs] = await this.db.$transaction([
      this.db.coreClinicUnit.findMany({ orderBy: { name: 'asc' } }),
      this.db.coreUser.findMany({ orderBy: { fullName: 'asc' }, select: accountSelect }),
      this.db.coreMasterRecord.findMany({ where: { catalog: { in: ['rooms', 'services', 'payers'] } },
        select: { id: true, name: true, code: true, catalog: true, isActive: true }, orderBy: { name: 'asc' } }),
    ]);
    return { units, users, refs };
  }

  async saveUnit(body: unknown, actor: Actor, id?: string) {
    const data = plain(body);
    onlyKeys(data, ['code', 'name', 'unitType', 'bpjsCode', 'locationIhsId', 'physicalLocation', 'isActive', 'updatedAt']);
    const fields = {
      code: string(data.code, 'Kode unit', 32, true)!.toUpperCase(),
      name: string(data.name, 'Nama unit', 120, true)!,
      unitType: oneOf(data.unitType, 'Jenis unit', unitTypes),
      bpjsCode: string(data.bpjsCode, 'Kode poli BPJS', 32),
      locationIhsId: string(data.locationIhsId, 'Location ID SATUSEHAT', 64),
      physicalLocation: string(data.physicalLocation, 'Lokasi fisik', 160),
      isActive: bool(data.isActive, true),
    };
    return this.unique(() => this.db.$transaction(async (tx) => {
      const existing = id ? await tx.coreClinicUnit.findUnique({ where: { id } }) : null;
      if (id && !existing) throw new NotFoundException('Unit tidak ditemukan.');
      if (existing && existing.unitType !== fields.unitType) {
        throw new ConflictException('Jenis unit tersimpan tidak dapat diubah. Buat unit baru jika diperlukan.');
      }
      if (id && !fields.isActive && await tx.regRegistration.findFirst({
        where: { polyclinicId: id, status: { in: ['REGISTERED', 'IN_PROGRESS'] } }, select: { id: true },
      })) throw new ConflictException('Selesaikan kunjungan aktif pada unit sebelum menonaktifkan.');
      if (id && !fields.isActive && await tx.regAppointment.findFirst({
        where: { polyclinicId: id, status: 'BOOKED' }, select: { id: true },
      })) throw new ConflictException('Unit masih memiliki booking. Selesaikan atau batalkan terlebih dahulu.');
      const unit = id
        ? await tx.coreClinicUnit.update({ where: { id, updatedAt: revision(data.updatedAt) }, data: fields })
        : await tx.coreClinicUnit.create({ data: fields });
      await this.writeAudit(tx, actor, id ? 'MASTER_UNIT_UPDATE' : 'MASTER_UNIT_CREATE', 'CoreClinicUnit', unit.id);
      return unit;
    }));
  }

  staff() {
    return this.db.coreStaffProfile.findMany({
      orderBy: { fullName: 'asc' },
      select: { id: true, fullName: true, profession: true, isActive: true, updatedAt: true },
    });
  }

  staffProfile(id: string, actor: Actor) {
    return this.db.$transaction(async (tx) => {
      const row = await tx.coreStaffProfile.findUnique({ where: { id } });
      if (!row) throw new NotFoundException('Profil petugas tidak ditemukan.');
      await this.writeAudit(tx, actor, 'MASTER_STAFF_READ', 'CoreStaffProfile', id);
      return row;
    });
  }

  async saveStaff(body: unknown, actor: Actor, id?: string) {
    const input = plain(body);
    const attributes = ['fullName', 'profession', 'specialty', 'nik', 'strNumber', 'sipNumber', 'bpjsDoctorCode', 'ihsPractitionerId', 'userId', 'isActive'];
    onlyKeys(input, [...attributes, 'updatedAt']);
    const nik = string(input.nik, 'NIK', 16);
    if (nik && !/^\d{16}$/.test(nik)) throw new BadRequestException('NIK harus berisi 16 angka.');
    const data = {
      fullName: string(input.fullName, 'Nama petugas', 160, true)!,
      profession: oneOf(input.profession, 'Profesi', professions),
      specialty: string(input.specialty, 'Spesialisasi', 120),
      nik, strNumber: string(input.strNumber, 'No. STR', 64), sipNumber: string(input.sipNumber, 'No. SIP', 64),
      bpjsDoctorCode: string(input.bpjsDoctorCode, 'Kode dokter BPJS', 32),
      ihsPractitionerId: string(input.ihsPractitionerId, 'IHS Practitioner ID', 64),
      userId: string(input.userId, 'ID akun', 64), isActive: bool(input.isActive, true),
    };
    return this.unique(() => this.db.$transaction(async (tx) => {
      if (data.userId) {
        const linked = await tx.coreUser.findUnique({ where: { id: data.userId }, select: accountSelect });
        if (!linked) throw new BadRequestException('Akun tidak ditemukan.');
        await tx.coreUser.update({ where: { id: linked.id }, data: {
          ...(linked.role.code !== 'ADMIN' ? { fullName: data.fullName } : {}),
          ...(linked.role.code === 'DOCTOR' ? { sipNumber: data.sipNumber, bpjsDoctorCode: data.bpjsDoctorCode,
            ihsPractitionerId: data.ihsPractitionerId } : {}),
        } });
      }
      const staff = id
        ? await tx.coreStaffProfile.update({ where: { id, updatedAt: revision(input.updatedAt) }, data })
        : await tx.coreStaffProfile.create({ data });
      await this.writeAudit(tx, actor, id ? 'MASTER_STAFF_UPDATE' : 'MASTER_STAFF_CREATE', 'CoreStaffProfile', staff.id);
      return staff;
    }));
  }

  async saveAccount(body: unknown, actor: Actor, id?: string) {
    const input = plain(body);
    onlyKeys(input, ['username', 'fullName', 'roleCode', 'password', 'isActive', 'isDummy', 'updatedAt']);
    const username = string(input.username, 'Username', 128, true)!.toLowerCase();
    const fullName = string(input.fullName, 'Nama akun', 160, true)!;
    if (!/^[a-z0-9][a-z0-9._@+-]+$/.test(username)) throw new BadRequestException('Format username tidak valid.');
    const roleCode = oneOf(input.roleCode, 'Peran', accountRoles);
    const password = input.password;
    if ((!id || (password !== undefined && password !== '')) &&
        (typeof password !== 'string' || password.length < 16 || Buffer.byteLength(password, 'utf8') > 72)) {
      throw new BadRequestException('Kata sandi wajib berisi minimal 16 karakter dan maksimal 72 byte.');
    }
    const passwordHash = typeof password === 'string' && password ? await bcrypt.hash(password, 10) : undefined;
    return this.unique(() => this.db.$transaction(async (tx) => {
      const old = id ? await tx.coreUser.findUnique({ where: { id }, select: accountSelect }) : null;
      if (id && !old) throw new NotFoundException('Akun tidak ditemukan.');
      if (old?.role.code === 'ADMIN') throw new ForbiddenException('Akun administrator dikelola melalui proses provisioning.');
      const role = await tx.coreRole.upsert({ where: { code: roleCode }, create: { code: roleCode, name: roleCode, permissions: [] }, update: {} });
      const account = {
        username, fullName, roleId: role.id, isActive: bool(input.isActive, old?.isActive ?? true),
        isDummy: old?.isDummy ?? bool(input.isDummy, false),
      };
      const saved = id
        ? await tx.coreUser.update({ where: { id, updatedAt: revision(input.updatedAt) }, data: { ...account, passwordHash }, select: accountSelect })
        : await tx.coreUser.create({ data: { ...account, passwordHash: passwordHash! }, select: accountSelect });
      if (old && (passwordHash || !saved.isActive || old.role.code !== roleCode || old.username !== username)) {
        await tx.coreAuthSession.deleteMany({ where: { userId: saved.id } });
      }
      await this.writeAudit(tx, actor, id ? 'MASTER_ACCOUNT_UPDATE' : 'MASTER_ACCOUNT_CREATE', 'CoreUser', saved.id);
      return saved;
    }));
  }

  medicines(query?: string) {
    const q = string(query, 'Pencarian obat', 100);
    return this.db.phaMedicine.findMany({
      where: q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { code: { contains: q, mode: 'insensitive' } }] } : {},
      orderBy: { name: 'asc' }, take: 100,
    });
  }
}
