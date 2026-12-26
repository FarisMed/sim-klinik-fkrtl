import { BadRequestException, ConflictException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import { connect } from 'node:net';
import { AuditService } from '../core/audit.service';
import { ImageChangeDto } from './dto/upsert-encounter.dto';

// sharp exposes its callable CommonJS export directly.
const sharp: typeof import('sharp').default = require('sharp');

function limit(name: string, initial: number, ceiling: number) {
  const value = Number(process.env[name] ?? initial);
  if (!Number.isSafeInteger(value) || value < 1 || value > ceiling) throw new Error('Invalid ' + name);
  return value;
}
export const imageBytes = limit('USG_IMAGE_MAX_BYTES', 10 * 1024 * 1024, 10 * 1024 * 1024);
export const imageLimit = limit('USG_REPORT_MAX_IMAGES', 20, 100);

export type ImageUpload = { buffer: Buffer; mimetype: string };
export const checksum = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');

// ClamAV INSTREAM, loopback only. No temporary names or network destinations from requests.
function scan(bytes: Buffer) {
  return new Promise<void>((resolve, reject) => {
    const socket = connect({ host: '127.0.0.1', port: limit('USG_CLAMD_PORT', 3310, 65535) });
    const fail = () => {
      socket.destroy();
      reject(new ServiceUnavailableException('Pemindai lokal tidak tersedia.'));
    };
    const timer = setTimeout(fail, 12000);
    socket.on('close', () => clearTimeout(timer));
    socket.on('error', fail);
    let response = '';
    socket.on('connect', () => {
      const size = Buffer.alloc(4);
      size.writeUInt32BE(bytes.length);
      socket.write('zINSTREAM\0');
      socket.write(size);
      socket.write(bytes);
      socket.write(Buffer.alloc(4));
    });
    socket.on('data', chunk => {
      response += chunk.toString();
      if (response.length > 1024) return fail();
      if (!response.includes('\0')) return;
      if (response === 'stream: OK\0') resolve();
      else if (response.endsWith(' FOUND\0')) reject(new BadRequestException('Berkas ditolak pemindai.'));
      else fail();
      socket.destroy();
    });
    socket.on('close', () => { if (!response.includes('\0')) fail(); });
  });
}

export async function validateImage(file: ImageUpload) {
  const { buffer, mimetype } = file;
  if (buffer.length < 12 || buffer.length > imageBytes) throw new BadRequestException('Ukuran citra tidak sesuai.');
  const jpeg = mimetype === 'image/jpeg';
  const valid = jpeg ? buffer[0] === 255 && buffer[1] === 216 && buffer.readUInt16BE(buffer.length - 2) === 0xffd9
    : mimetype === 'image/png' && buffer.subarray(0,8).toString('hex') === '89504e470d0a1a0a'
      && buffer.subarray(-12).toString('hex') === '0000000049454e44ae426082';
  if (!valid) throw new BadRequestException('Berkas JPEG/PNG tidak valid atau terlalu besar.');
  await scan(buffer);
  try {
    const decoder = sharp(buffer, { limitInputPixels: 32000000, failOn: 'warning' });
    const meta = await decoder.metadata();
    if (meta.format !== (jpeg ? 'jpeg' : 'png') || (meta.pages ?? 1) !== 1) throw new Error();
    await decoder.stats();
  } catch {
    throw new BadRequestException('Citra rusak, terlalu besar atau format tidak sesuai.');
  }
}

export async function changeImage(tx: Prisma.TransactionClient, audit: AuditService, actorId: string,
  patientId: string, encounterId: string, episodeId: string, change: ImageChangeDto, file?: ImageUpload, ip?: string) {
  const { reportId, fetusId, documentId, caption, examType, sortOrder, includeInPrint, action } = change;
  const report = await tx.clnDiagnosticReport.findFirst({ where: { id: reportId, encounterId,
    reportType: 'OBSTETRIC_ULTRASOUND', status: 'DRAFT', verifiedAt: null,
    encounter: { pregnancyEpisodeId: episodeId, practitionerId: actorId, registration: { patientId }, signedAt: null } },
    select: { e02ClnUltrasoundReportDiagnosticReportId: { select: { id: true } } } });
  const ultrasound = report?.e02ClnUltrasoundReportDiagnosticReportId;
  if (!ultrasound) throw new ConflictException('Draft USG tidak dapat diubah.');
  const scope = { reportId, patientId, encounterId, documentType: 'USG_IMAGE', status: 'DRAFT' };
  let id = documentId;
  if (action === 'ADD') {
    if (!file || documentId) throw new BadRequestException('Pilih citra USG.');
    if (fetusId && !await tx.clnFetalBiometry.findFirst({ where: { ultrasoundReportId: ultrasound.id,
      fetusId, fetus: { pregnancyEpisodeId: episodeId, status: 'ACTIVE' } } })) throw new NotFoundException('Janin tidak tersedia dalam laporan.');
    const count = await tx.clnUltrasoundImage.count({ where: { document: scope, removed: false } });
    if (count >= imageLimit) throw new ConflictException('Batas citra per laporan tercapai.');
    const key = randomUUID();
    await tx.clnPrivateObject.create({ data: { key, content: file.buffer }, select: { key: true } });
    const doc = await tx.clnClinicalDocument.create({ data: { ...scope, title: caption ?? '', documentVersion: 1,
      objectKey: key, mimeType: file.mimetype, sizeBytes: file.buffer.length, contentSha256: checksum(file.buffer),
      createdById: actorId, ultrasoundImage: { create: { fetusId, examType, sortOrder: sortOrder ?? count + 1, includeInPrint } } } });
    id = doc.id;
  } else {
    if (!documentId || file) throw new BadRequestException('Identitas citra diperlukan.');
    const image = await tx.clnUltrasoundImage.findFirst({ where: { documentId, document: scope, removed: false, fetusId: fetusId ?? null } });
    if (!image) throw new NotFoundException('Citra tidak tersedia.');
    const remove = action === 'REMOVE';
    await tx.clnClinicalDocument.update({ where: { id: documentId }, data: {
      updatedById: actorId, ...(remove ? { status: 'WITHDRAWN' } : { title: caption }),
      ultrasoundImage: { update: remove ? { removed: true, includeInPrint: false } : { examType, sortOrder, includeInPrint } },
    } });
  }
  await audit.record({ actorId, moduleCode: 'CLN', action: 'USG_IMAGE_' + action, entityType: 'ClnClinicalDocument',
    entityId: id, metadata: { reportId, fetusId: fetusId ?? null, includeInPrint: includeInPrint ?? false, sortOrder: sortOrder ?? null }, ipAddress: ip }, tx);
}
