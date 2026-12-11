# WP09.8.1 — PAT REG CLN PHA BIL inventory supplement
2026-12-11 | Static inspection; partial until DTO/shared helper and full tree reconciliation. No runtime tests.

## pat/pat.service.ts
Blob: 0e7941e0ad9cb0f921768879b4bd00c32b51d92d; 307 lines.

### Legacy and workflow evidence (source lines)
- L166: `await this.auditService.record({`
- L181: `async searchPatients(query: string | undefined, actorId: string, roleCode: string, ip?: string) {`
- L183: `const canSearchByIdentity = roleCode === 'ADMIN' || roleCode === 'REGISTRATION';`
- L188: `...this.patientScope(actorId, roleCode),`
- L213: `await this.auditService.record({`
- L226: `return patients.map((patient) => this.presentPatient(patient, roleCode));`
- L229: `async getPatientById(id: string, actorId: string, roleCode: string, ip?: string) {`
- L231: `where: { id, ...this.patientScope(actorId, roleCode) }, include: { identities: true },`
- L234: `await this.auditService.record({`
- L242: `fullIdentityReturned: roleCode === 'ADMIN' || roleCode === 'REGISTRATION',`
- L246: `return this.presentPatient(patient, roleCode);`
- L249: `async updatePatient(id: string, dto: UpdatePatientDto, actorId: string, roleCode: string, ip?: string) {`
- L289: `await this.auditService.record({`
- L303: `return this.presentPatient(updated, roleCode);`

### Declared methods / functions
- constructor(
- private patientScope(actorId: string, role: string): Prisma.PatPatientWhereInput {
- private presentPatient(patient: PatientWithIdentities, role: string) {
- private async findPatientById(id: string, db: Prisma.TransactionClient = this.prisma): Promise<PatientWithIdentities> {
- private async generateNextMrn(tx: Prisma.TransactionClient): Promise<string> {
- private async assertIdentitiesAvailable(
- async createPatient(dto: CreatePatientDto, actorId: string, ip?: string) {
- async searchPatients(query: string | undefined, actorId: string, roleCode: string, ip?: string) {
- async getPatientById(id: string, actorId: string, roleCode: string, ip?: string) {
- async updatePatient(id: string, dto: UpdatePatientDto, actorId: string, roleCode: string, ip?: string) {

## reg/reg.service.ts
Blob: 4003a534bd080da977847d65de94b7a1c30f49f9; 839 lines.

### Legacy and workflow evidence (source lines)
- L3: `import { lockClinicVisit } from '../../clinic-visit-lock';`
- L20: `import { assertAdmitted, lockQueueKey } from './queue-flow';`
- L96: `await lockClinicVisit(tx, id);`
- L102: `await this.unitAccess.assertUnit(tx, actor, registration.polyclinicId);`
- L116: `await this.auditService.record({`
- L154: `await this.unitAccess.assertUnit(tx, actor, dto.polyclinicId);`
- L155: `await lockQueueKey(tx, 'REG:DOCTOR-SESSION:${dto.practitionerId}:${yyyymmdd}');`
- L156: `await this.assertPractitioner(tx, dto.practitionerId);`
- L163: `practitionerId: dto.practitionerId, sessionDate: dateObj,`
- L169: `await this.auditService.record({`
- L183: `(doctorId && session.practitionerId !== doctorId)) {`
- L191: `if (reserved + arrived >= session.capacity) throw new ConflictException('Kuota sesi dokter sudah penuh.');`
- L199: `await this.unitAccess.assertUnit(tx, actor, dto.polyclinicId);`
- L217: `if (dto.bookingSource === 'MOBILE_JKN' && (!dto.externalBookingCode || !dto.clinicSessionId || dto.payerType !== 'BPJS')) {`
- L240: `? await this.reserveClinicSession(tx, dto.clinicSessionId, dto.polyclinicId, dateObj, dto.practitionerId)`
- L242: `const practitionerId = session?.practitionerId ?? dto.practitionerId;`
- L243: `await this.assertPractitioner(tx, practitionerId);`
- L250: `practitionerId: practitionerId ?? null,`
- L255: `payerType: dto.payerType ?? 'SELF_PAY',`
- L268: `await this.auditService.record({`
- L286: `if (this.unitAccess.enforced() && actor.role === 'DOCTOR') where.practitionerId = actor.sub;`
- L311: `await this.unitAccess.assertUnit(tx, actor, appointment.polyclinicId);`
- L317: `await this.auditService.record({`
- L357: `practitionerId: appt.practitionerId ?? undefined,`
- L364: `payerType: appt.payerType as 'SELF_PAY' | 'BPJS' | 'INSURANCE',`
- L373: `tx: Prisma.TransactionClient, ticketId: string, visit: { id: string; payerType: string; registrationDate: Date }, admitted: boolean,`
- L375: `const service = visit.payerType === 'BPJS' ? 'ADM_BPJS' : 'ADM_UMUM';`
- L392: `await this.unitAccess.assertUnit(tx, actor, dto.polyclinicId);`
- L420: `(dto.payerType !== undefined && appointment.payerType !== dto.payerType) ||`
- L428: `if (dto.identityVerified && registered.payerType !== 'BPJS' && registered.queue?.stage && !registered.queue.admittedAt) {`
- L429: `await lockClinicVisit(tx, registered.id);`
- L436: `await this.auditService.record({`
- L446: `await lockClinicVisit(tx, registered.id);`
- L459: `const payerType = dto.payerType ?? 'SELF_PAY';`
- L484: `tx, clinicSessionId, dto.polyclinicId, dateObj, dto.practitionerId, Boolean(appointment?.clinicSessionId),`
- L486: `const practitionerId = session?.practitionerId ?? dto.practitionerId ?? appointment?.practitionerId ?? null;`
- L487: `const admittedAt = session && payerType !== 'BPJS' && dto.identityVerified ? new Date() : null;`
- L488: `await this.assertPractitioner(tx, practitionerId ?? undefined);`
- L508: `practitionerId: appointment?.practitionerId ?? null,`
- L524: `practitionerId,`
- L528: `payerType,`
- L559: `await this.auditService.record({`
- L569: `payerType: created.payerType,`
- L570: `practitionerSubstituted: Boolean(appointment && appointment.practitionerId !== practitionerId),`
- L580: `await lockClinicVisit(tx, registrationId);`
- L584: `await this.unitAccess.assertUnit(tx, actor, visit.polyclinicId);`
- L588: `await assertAdmitted(tx, visit, { ...visit.queue, admittedAt: visit.queue.admittedAt ?? new Date() });`
- L595: `await this.auditService.record({`
- L628: `await lockClinicVisit(tx, id);`
- L638: `await this.unitAccess.assertUnit(tx, actor, reg.polyclinicId);`
- L669: `await this.auditService.record({`
- L694: `else where.OR = [{ stage: null }, { registration: { practitionerId: actor.sub } }];`
- L710: `payerType: true,`
- L725: `await lockClinicVisit(tx, locator.registrationId);`
- L742: `await this.unitAccess.assertUnit(tx, actor, queue.polyclinicId);`
- L759: `await assertAdmitted(tx, queue.registration, queue);`
- L764: `if (queue.registration.practitionerId !== actorId) throw new ForbiddenException('Antrean hanya dapat dilayani dokter sesi.');`
- L821: `await this.auditService.record({`

### Declared methods / functions
- constructor(
- private normalizeDateOnly(input?: string): { dateObj: Date; yyyymmdd: string } {
- private buildQueuePrefix(unitCode: string): string {
- private async generateRegistrationNumber(tx: Prisma.TransactionClient, dateObj: Date, yyyymmdd: string): Promise<string> {
- private async generateAppointmentCode(tx: Prisma.TransactionClient, dateObj: Date, yyyymmdd: string): Promise<string> {
- private async assertPractitioner(tx: Prisma.TransactionClient, id?: string) {
- private async assertWorkflowActor(tx: Prisma.TransactionClient, actorId: string, roles: string[]) {
- async completeRegistration(id: string, actorId: string, ip?: string) {
- async listClinicDoctors() {
- async listClinicSessions(actor: UnitActor, date?: string) {
- async createClinicSession(dto: CreateClinicSessionDto, actorId: string, ip?: string) {
- private async reserveClinicSession(
- async createAppointment(dto: CreateAppointmentDto, actorId: string, ip?: string) {
- async listAppointments(actor: UnitActor, date?: string, polyclinicId?: string) {
- async cancelBookedAppointment(appointmentId: string, actorId: string, ip?: string) {
- async checkInBooking(bookingCode: string, actorId: string, ip?: string, admissionTicketId?: string) {
- async checkInAppointment(appointmentId: string, actorId: string, ip?: string, confirmIdentity = false, admissionTicketId?: string) {
- private async linkAdmissionTicket(
- async createRegistration(dto: CreateRegistrationDto, actorId: string, ip?: string) {
- async confirmAdmission(registrationId: string, actorId: string, ip?: string) {
- async listRegistrations(actor: UnitActor, date?: string, polyclinicId?: string) {
- async cancelRegistration(id: string, dto: CancelRegistrationDto, actorId: string, ip?: string) {
- async listQueues(date: string | undefined, polyclinicId: string | undefined, actor: UnitActor) {
- async updateQueueStatus(queueId: string, dto: UpdateQueueStatusDto, actorId: string, ip?: string) {

## cln/cln.service.ts
Blob: ba408f32201443fe509ca6e5b56b4983fb9eed80; 557 lines.

### Legacy and workflow evidence (source lines)
- L2: `import { assertAdmitted, issueServiceTicket } from '../reg/queue-flow';`
- L4: `import { lockClinicVisit } from '../../clinic-visit-lock';`
- L81: `practitionerId: null,`
- L84: `encounter: { practitionerId: null, status: 'IN_PROGRESS', signedAt: null },`
- L90: `if (!triageView && (row.practitionerId || row.registration.practitionerId || row.status !== 'IN_PROGRESS')) return row;`
- L165: `async upsertEncounter(dto: UpsertEncounterDto, actorId: string, roleCode: string, ip?: string, expectedVersion?: string) {`
- L170: `await lockClinicVisit(tx, dto.registrationId);`
- L171: `if (!['DOCTOR', 'NURSE'].includes(roleCode) || !await tx.coreUser.findFirst({`
- L172: `where: { id: actorId, isActive: true, role: { code: roleCode } }, select: { id: true },`
- L184: `if (roleCode === 'NURSE' && includesDoctorOwnedFields) {`
- L196: `await this.unitAccess.assertUnit(tx, { sub: actorId, role: roleCode }, registration.polyclinicId);`
- L202: `await assertAdmitted(tx, registration, registration.queue);`
- L203: `const stage = roleCode === 'NURSE' ? 'TRIAGE' : 'DOCTOR';`
- L208: `const currentPractitionerId = registration.encounter?.practitionerId ?? null;`
- L209: `const assignedPractitionerId = currentPractitionerId ?? registration.practitionerId;`
- L210: `if (this.unitAccess.enforced() && roleCode === 'DOCTOR' && !assignedPractitionerId) {`
- L213: `const writesDoctorFields = roleCode === 'DOCTOR' && includesDoctorOwnedFields;`
- L214: `if (roleCode === 'DOCTOR' && assignedPractitionerId && assignedPractitionerId !== actorId) {`
- L224: `if ((roleCode === 'NURSE' || !assignedPractitionerId) &&`
- L228: `if ((registration.encounter?.practitionerId && writesDoctorFields && !expectedVersion) ||`
- L234: `const practitionerId = assignedPractitionerId ?? (writesDoctorFields ? actorId : null);`
- L252: `practitionerId,`
- L263: `where: { id: encounterId, status: 'IN_PROGRESS', practitionerId: currentPractitionerId },`
- L265: `...(practitionerId !== currentPractitionerId ? { practitionerId } : {}),`
- L350: `unitPrice: new Prisma.Decimal(p.unitPrice ?? 0),`
- L368: `await this.auditService.record({`
- L382: `return this.presentEncounter(saved, roleCode);`
- L389: `id: encounterId, practitionerId: actorId, status: { in: ['SIGNED', 'AMENDED'] },`
- L405: `async signEncounter(encounterId: string, actorId: string, roleCode: string, ip?: string, expectedVersion?: string) {`
- L409: `await lockClinicVisit(tx, locator.registrationId);`
- L410: `if (roleCode !== 'DOCTOR' || !await tx.coreUser.findFirst({`
- L427: `if (roleCode === 'DOCTOR' && encounter.practitionerId !== actorId) {`
- L434: `await this.unitAccess.assertUnit(tx, { sub: actorId, role: roleCode }, registration.polyclinicId);`
- L436: `await assertAdmitted(tx, registration, registration.queue);`
- L452: `where: { id: encounterId, status: 'IN_PROGRESS', practitionerId: actorId },`
- L455: `practitionerId: encounter.practitionerId ?? actorId,`
- L463: `await this.auditService.record({`
- L480: `await this.auditService.record({`
- L484: `if (registration.payerType === 'SELF_PAY') {`
- L504: `await lockClinicVisit(tx, locator.registrationId);`
- L513: `if (encounter.practitionerId !== actorId || !await tx.coreUser.findFirst({`
- L518: `await this.unitAccess.assertUnit(tx, { sub: actorId, role: 'DOCTOR' }, encounter.registration.polyclinicId);`
- L533: `where: { id: encounterId, practitionerId: actorId },`
- L541: `await this.auditService.record({`

### Declared methods / functions
- constructor(
- private async generateEncounterNumber(tx: Prisma.TransactionClient, yyyymmdd: string): Promise<string> {
- private encounterReadScope(actorId: string, role: string): Prisma.RegRegistrationWhereInput {
- private presentEncounter(row: Prisma.ClnEncounterGetPayload<{ include: typeof ENCOUNTER_INCLUDE }>, role: string) {
- async listEncounters(actorId: string, role: string, date?: string, polyclinicId?: string) {
- async getByRegistrationId(registrationId: string, actorId: string, role: string) {
- async getPatientClinicalHistory(patientId: string, actorId: string) {
- async upsertEncounter(dto: UpsertEncounterDto, actorId: string, roleCode: string, ip?: string, expectedVersion?: string) {
- async getPharmacyTickets(encounterId: string, actorId: string) {
- async signEncounter(encounterId: string, actorId: string, roleCode: string, ip?: string, expectedVersion?: string) {
- async createAddendum(encounterId: string, dto: CreateAddendumDto, actorId: string, ip?: string) {

## pha/pha.service.ts
Blob: 25595cd5cc9825cc61273f0d0a73a72b6bd8be41; 769 lines.

### Legacy and workflow evidence (source lines)
- L3: `import { ACTIVE_OUTPATIENT_SEP, assertAdmitted, hasPaidPrescription } from '../reg/queue-flow';`
- L4: `import { lockClinicVisit } from '../../clinic-visit-lock';`
- L32: `payerType: true,`
- L87: `await tx.coreAuditLog.create({`
- L131: `async listMedicines(query?: string, roleCode?: string) {`
- L156: `purchasePrice: roleCode === 'ADMIN' || roleCode === 'PHARMACY',`
- L200: `unitPrice: new Prisma.Decimal(dto.unitPrice),`
- L202: `isFornas: dto.isFornas ?? true,`
- L272: `if (dto.unitPrice !== undefined) patch.unitPrice = new Prisma.Decimal(dto.unitPrice);`
- L274: `if (dto.isFornas !== undefined) patch.isFornas = dto.isFornas;`
- L383: `async createPrescription(dto: CreatePrescriptionDto, actorId: string, roleCode: string, ip?: string) {`
- L384: `if (roleCode !== 'DOCTOR') throw new ForbiddenException('Resep memerlukan dokter aktif');`
- L388: `await lockClinicVisit(tx, locator.registrationId);`
- L394: `if (encounter.practitionerId !== actorId || !await tx.coreUser.findFirst({`
- L399: `await this.unitAccess.assertUnit(tx, { sub: actorId, role: roleCode }, encounter.registration.polyclinicId);`
- L424: `await assertAdmitted(tx, encounter.registration, queue);`
- L446: `const unitPrice = medicine.unitPrice;`
- L453: `unitPrice,`
- L454: `subtotal: unitPrice.mul(item.quantity),`
- L522: `id: true, status: true, payerType: true, careType: true, registrationDate: true,`
- L550: `registration: { status: string; careType: string; payerType: string },`
- L555: `if (registration.careType === 'OUTPATIENT' && ['SELF_PAY', 'BPJS'].includes(registration.payerType)) {`
- L557: `if (registration.payerType === 'BPJS' && !hasActiveSep) return 'SEP_PENDING';`
- L558: `if (registration.payerType === 'SELF_PAY' && !paid) return 'PAYMENT_PENDING';`
- L588: `async cancelPrescription(id: string, reason: string, actorId: string, roleCode: string, ip?: string) {`
- L596: `await lockClinicVisit(tx, locator.encounter.registrationId);`
- L603: `if (roleCode === 'DOCTOR' && existing.prescriberId !== actorId) {`
- L606: `await this.unitAccess.assertUnit(tx, { sub: actorId, role: roleCode }, existing.encounter.registration.polyclinicId);`
- L632: `await lockClinicVisit(tx, locator.encounter.registrationId);`
- L646: `const sep = isOutpatient && registration.payerType === 'BPJS'`
- L651: `const paid = isOutpatient && registration.payerType === 'SELF_PAY'`
- L652: `? await hasPaidPrescription(tx, registration.id, rx.items.map((item) => item.id))`
- L722: `if (!isOutpatient || registration.payerType !== 'SELF_PAY') {`
- L723: `await this.billing.reconcileDispensing(tx, registration, actorId, ip);`

### Declared methods / functions
- constructor(
- private async audit(
- private async lockMedicine(tx: Prisma.TransactionClient, medicineId: string) {
- private async lockPrescription(tx: Prisma.TransactionClient, prescriptionId: string) {
- private async generatePrescriptionNumber(tx: Prisma.TransactionClient, yyyymmdd: string): Promise<string> {
- async listMedicines(query?: string, roleCode?: string) {
- async createMedicine(dto: CreateMedicineDto, actorId: string, ip?: string) {
- async updateMedicine(id: string, dto: UpdateMedicineDto, actorId: string, ip?: string) {
- async receiveStock(medicineId: string, dto: ReceiveStockDto, actorId: string, ip?: string) {
- async adjustStock(medicineId: string, dto: AdjustStockDto, actorId: string, ip?: string) {
- async createPrescription(dto: CreatePrescriptionDto, actorId: string, roleCode: string, ip?: string) {
- private prescriptionScope(actor?: UnitActor): Prisma.PhaPrescriptionWhereInput {
- async listPrescriptions(filters: { status?: string; date?: string; q?: string; visitId?: string; invoiceId?: string; prescriptionId?: string } = {}, showReleaseStatus = false, actor?: UnitActor) {
- private prescriptionReleaseStatus(
- async getPrescription(id: string, actor: UnitActor) {
- async verifyPrescription(id: string, actorId: string, ip?: string) {
- async cancelPrescription(id: string, reason: string, actorId: string, roleCode: string, ip?: string) {
- async dispensePrescription(prescriptionId: string, actorId: string, ip?: string) {
- async listStockMovements(filters: { medicineId?: string; batchId?: string; movementType?: string; from?: string; to?: string } = {}) {
- private parseExpiry(value: string): Date {
- private assertUuid(value: string, field: string) {

## bil/bil.service.ts
Blob: 4fdd7fbdd2e6224afe5903c7c8230bb13ad6745d; 588 lines.

### Legacy and workflow evidence (source lines)
- L1: `import { lockClinicVisit } from '../../clinic-visit-lock';`
- L21: `payerType: true,`
- L38: `unitPrice: Prisma.Decimal;`
- L55: `await tx.coreAuditLog.create({`
- L103: `if (filters.payerType) where.payerType = filters.payerType;`
- L130: `payerType: 'SELF_PAY',`
- L148: `where: { id: registrationId, careType: 'OUTPATIENT', payerType: 'SELF_PAY', status: { not: 'CANCELLED' } },`
- L171: `await lockClinicVisit(tx, registrationId);`
- L196: `unitPrice: item.unitPrice,`
- L197: `subtotal: item.unitPrice.mul(quantity),`
- L244: `async reconcileDispensing(`
- L246: `registration: { id: string; registrationNumber: string; payerType: string; status: string },`
- L326: `const billBeforeDispense = registration.payerType === 'SELF_PAY' && registration.careType === 'OUTPATIENT';`
- L340: `rows.push({ itemCategory: 'REGISTRATION', referenceType: 'REGISTRATION', referenceId: registration.id, description: 'Biaya pendaftaran', quantity: 1, unitPrice: fee, subtotal: fee });`
- L344: `rows.push({ itemCategory: 'CONSULTATION', referenceType: 'REGISTRATION', referenceId: registration.id, description: 'Jasa konsultasi dokter', quantity: 1, unitPrice: fee, subtotal: fee });`
- L347: `const unitPrice = new Prisma.Decimal(procedure.unitPrice);`
- L350: `description: procedure.procedureName, quantity: procedure.quantity, unitPrice,`
- L351: `subtotal: unitPrice.mul(procedure.quantity),`
- L370: `registration: { id: string; payerType: string; registrationNumber: string },`
- L389: `payerType: registration.payerType,`
- L470: `if (registration.payerType === 'BPJS' && dto.paymentMethod !== 'BPJS_CLAIM') {`
- L473: `const billBeforeDispense = registration.payerType === 'SELF_PAY' && registration.careType === 'OUTPATIENT';`

### Declared methods / functions
- constructor(private readonly prisma: PrismaService) {}
- private async audit(
- private parseDate(value?: string): Date {
- private async nextInvoiceNumber(tx: Prisma.TransactionClient, prefix: string): Promise<string> {
- private async nextReceiptNumber(tx: Prisma.TransactionClient, prefix: string): Promise<string> {
- async listInvoices(filters: InvoiceQueryDto = {}) {
- async listReadyOutpatientVisits() {
- async getOutpatientCheckout(registrationId: string) {
- async getInvoice(id: string) {
- async lockRegistration(tx: Prisma.TransactionClient, registrationId: string) {
- private async medicationRows(
- private async syncMedication(
- async reconcileDispensing(
- async removeUnpaidPrescriptionItems(
- private assertOutpatientBillingReady(billBeforeDispense: boolean, encounterStatus?: string) {
- private issuedStatus(remainingAmount: Prisma.Decimal, paidAmount: Prisma.Decimal) {
- async generateInvoice(dto: GenerateInvoiceDto, actorId: string, ip?: string) {
- private async createInvoice(
- async issueInvoice(id: string, actorId: string, ip?: string) {
- async recordPayment(id: string, dto: CreatePaymentDto, actorId: string, ip?: string) {
- async voidInvoice(id: string, reason: string, actorId: string, ip?: string) {
- async dailySummary(date?: string) {

## reg/service-queue.service.ts
Blob: 33b5a14d1d310565a5f3eb01516e43dfa54670a5; 196 lines.

### Legacy and workflow evidence (source lines)
- L4: `import { lockClinicVisit } from '../../clinic-visit-lock';`
- L8: `import { ACTIVE_OUTPATIENT_SEP, hasPaidPrescription, issueServiceTicket, lockQueueKey, QueueService } from './queue-flow';`
- L78: `select: { signedAt: true, registration: { select: { id: true, payerType: true, registrationDate: true } } },`
- L86: `if (registration.payerType === 'BPJS' && !await tx.bpjsSepRecord.findFirst({`
- L91: `if (registration.payerType === 'SELF_PAY' && !await hasPaidPrescription(tx, registration.id, rx.items.map((item) => item.id))) {`
- L101: `if (locator.registrationId) await lockClinicVisit(tx, locator.registrationId);`
- L144: `await lockClinicVisit(tx, owner.registrationId);`

### Declared methods / functions
- constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}
- private assertStation(service: string, role: string) {
- async list(service: QueueService, role: string) {
- async issueAdmission(dto: IssueAdmissionTicketDto, actorId: string, ip?: string) {
- private async assertPrescriptionReady(tx: Prisma.TransactionClient, prescriptionId: string | null) {
- async update(id: string, dto: UpdateServiceTicketDto, actor: { id: string; role: string }, ip?: string) {
- async classifyPharmacy(id: string, dto: PharmacyLaneDto, actorId: string, ip?: string) {
- async callDisplay() {

## reg/queue-flow.ts
Blob: c290cef66dab0c69c0c36d311b8b6285111c0036; 69 lines.

### Legacy and workflow evidence (source lines)
- L24: `export async function assertAdmitted(`
- L26: `registration: { id: string; payerType: string; registrationDate: Date },`
- L31: `if (registration.payerType === 'BPJS' && !await tx.bpjsSepRecord.findFirst({`
- L61: `export async function hasPaidPrescription(tx: Prisma.TransactionClient, registrationId: string, itemIds: string[]) {`

### Declared methods / functions
- export async function lockQueueKey(tx: Prisma.TransactionClient, key: string) {
- export async function assertAdmitted(
- export async function issueServiceTicket(
- export async function hasPaidPrescription(tx: Prisma.TransactionClient, registrationId: string, itemIds: string[]) {

## pat.module.ts
Blob: 62cb57db15996a706ef7257138412d80accfaacb
- import { Module } from '@nestjs/common';
- import { CoreModule } from '../core/core.module';
- import { PatController } from './pat.controller';
- import { PatService } from './pat.service';

## pat.controller.ts
Blob: 2593595b4f374181359aa5423dbd21e01322c497
- import { PatService } from './pat.service';
- import { CreatePatientDto } from './dto/create-patient.dto';
- import { UpdatePatientDto } from './dto/update-patient.dto';
- import { AuthenticatedRequest } from '../core/guards/jwt-auth.guard';
- import { Roles } from '../core/decorators/roles.decorator';
- @Controller('pat/patients')
- @Post()
- @Roles('ADMIN', 'REGISTRATION')
- @Body() dto: CreatePatientDto,
- @Get()
- @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER')
- search(@Query('q') q: string | undefined, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
- @Get(':id')
- @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER')
- detail(@Param('id') id: string, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
- @Patch(':id')
- @Roles('ADMIN', 'REGISTRATION')
- @Param('id') id: string,
- @Body() dto: UpdatePatientDto,

## reg.module.ts
Blob: bd8ff53dfad581bfef3ad2158b765c78f796000a
- import { Module } from '@nestjs/common';
- import { CoreModule } from '../core/core.module';
- import { PatModule } from '../pat/pat.module';
- import { RegController } from './reg.controller';
- import { RegService } from './reg.service';
- import { ServiceQueueService } from './service-queue.service';

## reg.controller.ts
Blob: 7ef44e87624b2adfedb4ffacb70cdfa9d56fc51f
- import { RegService } from './reg.service';
- import { CreateRegistrationDto } from './dto/create-registration.dto';
- import { CreateAppointmentDto } from './dto/create-appointment.dto';
- import { UpdateQueueStatusDto } from './dto/update-queue-status.dto';
- import { CancelRegistrationDto } from './dto/cancel-registration.dto';
- import { AuthenticatedRequest } from '../core/guards/jwt-auth.guard';
- import { Roles } from '../core/decorators/roles.decorator';
- import { CreateClinicSessionDto, IssueAdmissionTicketDto, UpdateServiceTicketDto, PharmacyLaneDto, CheckInBookingDto } from './dto/queue-flow.dto';
- import { ServiceQueueService } from './service-queue.service';
- import type { QueueService } from './queue-flow';
- @Controller('reg')
- @Get('clinic-sessions')
- @Roles('ADMIN', 'REGISTRATION')
- listClinicSessions(@Req() req: AuthenticatedRequest, @Query('date') date?: string) {
- @Get('clinic-doctors')
- @Roles('ADMIN', 'REGISTRATION')
- @Post('clinic-sessions')
- @Roles('ADMIN', 'REGISTRATION')
- createClinicSession(@Body() dto: CreateClinicSessionDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
- @Post('bookings/check-in')
- @Roles('ADMIN', 'REGISTRATION')
- checkInBooking(@Body() dto: CheckInBookingDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
- @Patch('registrations/:id/admit')
- @Roles('ADMIN', 'REGISTRATION')
- confirmAdmission(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
- @Get('service-queues/:service')
- @Roles('ADMIN', 'REGISTRATION', 'CASHIER', 'PHARMACY')
- listServiceQueue(@Param('service') service: QueueService, @Req() req: AuthenticatedRequest) {
- @Post('service-queues/admission')
- @Roles('ADMIN', 'REGISTRATION')
- issueAdmissionTicket(@Body() dto: IssueAdmissionTicketDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
- @Patch('service-queues/tickets/:id')
- @Roles('ADMIN', 'REGISTRATION', 'CASHIER', 'PHARMACY')
- updateServiceTicket(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateServiceTicketDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
- @Patch('service-queues/tickets/:id/pharmacy-lane')
- @Roles('ADMIN', 'PHARMACY')
- classifyPharmacy(@Param('id', ParseUUIDPipe) id: string, @Body() dto: PharmacyLaneDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
- @Get('queue-display')
- @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE', 'CASHIER', 'PHARMACY')
- @Post('appointments')
- @Roles('ADMIN', 'REGISTRATION')
- @Body() dto: CreateAppointmentDto,
- @Get('appointments')
- @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE')
- @Query('date') date?: string,
- @Query('polyclinicId') polyclinicId?: string,
- @Patch('appointments/:id/cancel')
- @Roles('ADMIN', 'REGISTRATION')
- cancelBookedAppointment(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
- @Post('appointments/:id/check-in')
- @Roles('ADMIN', 'REGISTRATION')
- @Param('id') id: string,
- @Post('registrations')
- @Roles('ADMIN', 'REGISTRATION')
- @Body() dto: CreateRegistrationDto,
- @Get('registrations')
- @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER')
- @Query('date') date?: string,
- @Query('polyclinicId') polyclinicId?: string,
- @Patch('registrations/:id/cancel')
- @Roles('ADMIN', 'REGISTRATION')
- @Param('id') id: string,
- @Body() dto: CancelRegistrationDto,
- @Patch('registrations/:id/complete')
- @Roles('ADMIN', 'REGISTRATION')
- completeRegistration(@Param('id') id: string, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
- @Get('queues')
- @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE')
- @Query('date') date?: string,
- @Query('polyclinicId') polyclinicId?: string,
- @Patch('queues/:id/status')
- @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE')
- @Param('id') id: string,
- @Body() dto: UpdateQueueStatusDto,

## cln.module.ts
Blob: 133e2bc61785b3e6c367b64bae2e711b8d839fd7
- import { Module } from '@nestjs/common';
- import { CoreModule } from '../core/core.module';
- import { RegModule } from '../reg/reg.module';
- import { ClnController } from './cln.controller';
- import { ClnService } from './cln.service';

## cln.controller.ts
Blob: df8bf520df39512afe4c6b266519ef016352f468
- import { ClnService } from './cln.service';
- import { UpsertEncounterDto } from './dto/upsert-encounter.dto';
- import { CreateAddendumDto } from './dto/create-addendum.dto';
- import { AuthenticatedRequest } from '../core/guards/jwt-auth.guard';
- import { Roles } from '../core/decorators/roles.decorator';
- @Controller('cln')
- @Get('encounters')
- @Roles('DOCTOR', 'NURSE')
- @Query('date') date?: string,
- @Query('polyclinicId') polyclinicId?: string,
- @Get('encounters/by-registration/:registrationId')
- @Roles('DOCTOR', 'NURSE')
- getByRegistration(@Param('registrationId') registrationId: string, @Req() req: AuthenticatedRequest) {
- @Get('encounters/:id/pharmacy-tickets')
- @Roles('DOCTOR')
- getPharmacyTickets(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: AuthenticatedRequest) {
- @Get('patients/:patientId/history')
- @Roles('DOCTOR')
- getPatientHistory(@Param('patientId') patientId: string, @Req() req: AuthenticatedRequest) {
- @Post('encounters')
- @Roles('DOCTOR', 'NURSE')
- @Body() dto: UpsertEncounterDto,
- @Post('encounters/:id/sign')
- @Roles('DOCTOR')
- @Param('id') id: string,
- @Post('encounters/:id/addendums')
- @Roles('DOCTOR')
- @Param('id') id: string,
- @Body() dto: CreateAddendumDto,

## pha.module.ts
Blob: edc2b66fc0aed56e8368d0f3a724e1f4d836017a
- import { Module } from '@nestjs/common';
- import { BilModule } from '../bil/bil.module';
- import { CoreModule } from '../core/core.module';
- import { ClnModule } from '../cln/cln.module';
- import { PhaController } from './pha.controller';
- import { PhaService } from './pha.service';

## pha.controller.ts
Blob: 55dfabb7606bd75d221d7ed1083df5af2f04e963
- import { PhaService } from './pha.service';
- import { CreateMedicineDto } from './dto/create-medicine.dto';
- import { ReceiveStockDto } from './dto/receive-stock.dto';
- import { CreatePrescriptionDto } from './dto/create-prescription.dto';
- import { UpdateMedicineDto } from './dto/update-medicine.dto';
- import { AdjustStockDto } from './dto/adjust-stock.dto';
- import { StockInDto } from './dto/stock-in.dto';
- import { CancelPrescriptionDto } from './dto/cancel-prescription.dto';
- import { AuthenticatedRequest } from '../core/guards/jwt-auth.guard';
- import { Roles } from '../core/decorators/roles.decorator';
- @Controller('pha')
- @Get(['medicines', 'items'])
- @Roles('ADMIN', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER')
- listMedicines(@Req() req: AuthenticatedRequest, @Query('q') q?: string) {
- @Post(['medicines', 'items'])
- @Roles('ADMIN', 'PHARMACY')
- createMedicine(@Body() dto: CreateMedicineDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
- @Patch('items/:id')
- @Roles('ADMIN', 'PHARMACY')
- @Param('id', new ParseUUIDPipe()) id: string,
- @Body() dto: UpdateMedicineDto,
- @Post('medicines/:id/receive-stock')
- @Roles('ADMIN', 'PHARMACY')
- @Param('id', new ParseUUIDPipe()) id: string,
- @Body() dto: ReceiveStockDto,
- @Post('batches/stock-in')
- @Roles('ADMIN', 'PHARMACY')
- stockIn(@Body() dto: StockInDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
- @Post('batches/adjust')
- @Roles('ADMIN', 'PHARMACY')
- @Body() dto: AdjustStockDto,
- @Get('prescriptions')
- @Roles('ADMIN', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER')
- @Query('status') status?: string,
- @Query('date') date?: string,
- @Query('q') q?: string,
- @Query('visitId') visitId?: string,
- @Query('invoiceId') invoiceId?: string,
- @Query('prescriptionId') prescriptionId?: string,
- @Get('prescriptions/:id')
- @Roles('ADMIN', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER')
- getPrescription(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: AuthenticatedRequest) {
- @Post('prescriptions')
- @Roles('DOCTOR')
- createPrescription(@Body() dto: CreatePrescriptionDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
- @Post('prescriptions/:id/verify')
- @Roles('ADMIN', 'PHARMACY')
- @Param('id', new ParseUUIDPipe()) id: string,
- @Post('prescriptions/:id/dispense')
- @Roles('ADMIN', 'PHARMACY')
- @Param('id', new ParseUUIDPipe()) id: string,
- @Post('prescriptions/:id/cancel')
- @Roles('ADMIN', 'DOCTOR', 'PHARMACY')
- @Param('id', new ParseUUIDPipe()) id: string,
- @Body() dto: CancelPrescriptionDto,
- @Get('stock-movements')
- @Roles('ADMIN', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER')
- @Query('medicineId') medicineId?: string,
- @Query('batchId') batchId?: string,
- @Query('movementType') movementType?: string,
- @Query('from') from?: string,
- @Query('to') to?: string,

## bil.module.ts
Blob: cd6a2504a5d1cb255d81b257bfaa590a066f693e
- import { Module } from '@nestjs/common';
- import { CoreModule } from '../core/core.module';
- import { BilController } from './bil.controller';
- import { BilService } from './bil.service';

## bil.controller.ts
Blob: e558c93b97ca79738ca5e4d0769479e38942b8c3
- import { AuthenticatedRequest } from '../core/guards/jwt-auth.guard';
- import { Roles } from '../core/decorators/roles.decorator';
- import { BilService } from './bil.service';
- import { GenerateInvoiceDto } from './dto/generate-invoice.dto';
- import { CreatePaymentDto } from './dto/create-payment.dto';
- import { VoidInvoiceDto } from './dto/void-invoice.dto';
- import { InvoiceQueryDto } from './dto/invoice-query.dto';
- @Controller('bil')
- @Get('invoices')
- @Roles('ADMIN', 'CASHIER', 'MANAGEMENT')
- listInvoices(@Query() query: InvoiceQueryDto) {
- @Get('outpatient-ready')
- @Roles('ADMIN', 'CASHIER')
- @Get('outpatient-checkout/:id')
- @Roles('ADMIN', 'CASHIER')
- getOutpatientCheckout(@Param('id', new ParseUUIDPipe()) id: string) {
- @Get('invoices/:id')
- @Roles('ADMIN', 'CASHIER', 'MANAGEMENT')
- getInvoice(@Param('id', new ParseUUIDPipe()) id: string) {
- @Post('invoices/generate')
- @Roles('ADMIN', 'CASHIER')
- @Body() dto: GenerateInvoiceDto,
- @Post('invoices/:id/issue')
- @Roles('ADMIN', 'CASHIER')
- issueInvoice(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
- @Post('invoices/:id/payments')
- @Roles('ADMIN', 'CASHIER')
- @Param('id', new ParseUUIDPipe()) id: string,
- @Body() dto: CreatePaymentDto,
- @Post('invoices/:id/void')
- @Roles('ADMIN', 'CASHIER')
- @Param('id', new ParseUUIDPipe()) id: string,
- @Body() dto: VoidInvoiceDto,
- @Get('summary/daily')
- @Roles('ADMIN', 'CASHIER', 'MANAGEMENT')
- dailySummary(@Query('date') date?: string) {

## Impact and gates
PAT: preserve patient identity exceptions and MRN; reconcile NIK normalization and scope. REG: replace user-based practitioner selection only after doctor authority/session/payer backfill; preserve booking capacity and admission/queue locks. CLN: preserve encounter ownership, signed record and addendum; replace procedure pricing only through approved tariff snapshots. PHA: preserve stock and prescription locks, payment/SEP release gates; verify Fornas and mapping independently. BIL: preserve invoice/payment history and dispensing reconciliation; separate patient liability, payer and internal tariff. PHA/BIL direct audit writers require reconciliation with AuditService. Do not infer runtime defects from static references. DTO bodies, shared helper closure, integration callers, migration history and complete directory manifest remain open.
