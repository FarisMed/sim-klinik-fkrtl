// Run with node -r ts-node/register on a disposable local database only.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { createServer } = require('node:net');
const sharp = require('sharp');
const { PrismaClient } = require('@prisma/client');
process.env.USG_REPORT_MAX_IMAGES = '5';
const { validateImage, changeImage, checksum, imageBytes } = require('../src/modules/cln/ultrasound-images');
const { ClnService } = require('../src/modules/cln/cln.service');
const { AuditService } = require('../src/modules/core/audit.service');

const target = new URL(process.env.DATABASE_URL);
assert.equal(target.hostname, '127.0.0.1');
assert.equal(target.username, 'synthetic');
assert.equal(target.port, '58492');
assert.match(target.pathname, /^\/usg_test_[0-9]+$/);
const db = new PrismaClient();
const audit = new AuditService(db);
const { UnitAccessService } = require('../src/modules/core/unit-access.service');
const unitAccess = new UnitAccessService({get: key => key === 'OUTPATIENT_ABAC_MODE' ? 'ENFORCE' : 'OFF'},db,audit);
const api = new ClnService(db, audit, unitAccess);
const code = () => randomUUID().slice(0,8);
const jpeg = async () => sharp({ create: { width: 64, height: 32, channels: 3, background: '#778899' } }).jpeg().toBuffer();

async function run() {
  const file = { buffer: await jpeg(), mimetype: 'image/jpeg' };
  const png = { buffer: await sharp(file.buffer).png().toBuffer(), mimetype: 'image/png' };
  let response = 'stream: OK';
  const scanner = createServer(socket => {
    socket.on('data', () => { if (!socket.writableEnded) socket.end(response + '\0'); });
    socket.on('error', () => {});
  });
  await new Promise(resolve => scanner.listen(0,'127.0.0.1',resolve));
  process.env.USG_CLAMD_PORT = String(scanner.address().port);
  try {
    await validateImage(file);
    await validateImage(png);
    await assert.rejects(validateImage({ ...file, mimetype: 'image/png' }));
    await assert.rejects(validateImage({ ...file, buffer: Buffer.from([255,216,255,217]) }));
    await assert.rejects(validateImage({ ...file, buffer: Buffer.concat([file.buffer, Buffer.alloc(imageBytes), Buffer.from([255,217])]) }));
    response = 'stream: synthetic FOUND';
    await assert.rejects(validateImage(file));
    console.log('PASS JPEG/PNG decode, MIME mismatch, corruption, oversize, simulated scan rejection');
  } finally { response = 'stream: OK'; scanner.unref(); }
  const role = await db.coreRole.create({ data: { code: 'DOCTOR', name: 'Synthetic' } });
  const { id: actor } = await db.coreUser.create({ data: { roleId: role.id, username: code(), fullName: 'Synthetic doctor', passwordHash: 'unused', isDummy: true } });
  const unit = await db.coreClinicUnit.create({ data: { code: code(), name: 'Synthetic', unitType: 'POLYCLINIC' } });
  const patient = await db.patPatient.create({ data: { mrn: code(), fullName: 'Synthetic patient', gender: 'FEMALE', isDummy: true } });
  const episode = await db.clnPregnancyEpisode.create({ data: { patientId: patient.id, status: 'ACTIVE', verificationStatus: 'VERIFIED', createdById: actor } });
  const fetuses = [];
  for (const fetusNumber of [1,2,3]) {
    fetuses.push(await db.clnFetus.create({ data: { pregnancyEpisodeId: episode.id, fetusNumber, status: 'ACTIVE', createdById: actor } }));
  }
  async function visit() {
    const reg = await db.regRegistration.create({ data: { registrationNumber: code(), patientId: patient.id, practitionerId: actor, polyclinicId: unit.id, registrationDate: new Date(), status: 'IN_PROGRESS', isDummy: true } });
    const encounter = await db.clnEncounter.create({ data: { encounterNumber: code(), registrationId: reg.id, practitionerId: actor, pregnancyEpisodeId: episode.id, status: 'IN_PROGRESS', isDummy: true } });
    const report = await db.clnDiagnosticReport.create({ data: { encounterId: encounter.id, title: 'Synthetic', reportType: 'OBSTETRIC_ULTRASOUND', status: 'DRAFT', conclusion: 'Synthetic', createdById: actor } });
    const usg = await db.clnUltrasoundReport.create({ data: { diagnosticReportId: report.id, examType: '4D', examAt: new Date(), createdById: actor } });
    for (const f of fetuses.slice(0,2)) await db.clnFetalBiometry.create({ data: { ultrasoundReportId: usg.id, fetusId: f.id, measuredAt: new Date(), createdById: actor } });
    return { reg, encounter, report };
  }
  const { reg, encounter, report } = await visit();
  const input = { reportId: report.id, patientId: patient.id, examType: '4D', action: 'ADD', includeInPrint: true };
  const write = (patch, image = file, owner = patient.id) => db.$transaction(tx => changeImage(tx, audit, actor, owner, encounter.id, episode.id, { ...input, ...patch }, image));
  await assert.rejects(write({ fetusId: fetuses[2].id }));
  await assert.rejects(write({ fetusId: randomUUID() }));
  await assert.rejects(write({}, file, randomUUID()));
  assert.equal(await db.clnPrivateObject.count(), 0);
  await assert.rejects(db.$transaction(async tx => {
    await changeImage(tx,audit,actor,patient.id,encounter.id,episode.id,input,file);
    throw new Error('synthetic rollback');
  }),/synthetic rollback/);
  assert.equal(await db.clnPrivateObject.count(),0);
  assert.equal(await db.clnClinicalDocument.count(),0);
  for (const f of fetuses.slice(0,2)) for (let n=1;n<=2;n++) await write({ fetusId: f.id, sortOrder: n });
  const { Module, ValidationPipe } = require('@nestjs/common');
  const { NestFactory } = require('@nestjs/core');
  const { ClnController } = require('../src/modules/cln/cln.controller');
  class FixtureModule {}
  Module({controllers:[ClnController], providers:[{provide:ClnService,useValue:api}]})(FixtureModule);
  const app = await NestFactory.create(FixtureModule,{logger:false,abortOnError:false});
  app.use((req,res,next) => { req.user={sub:actor,role:'DOCTOR'}; next(); });
  app.useGlobalPipes(new ValidationPipe({whitelist:true,forbidNonWhitelisted:true,transform:true}));
  await app.listen(0,'127.0.0.1');
  const url = await app.getUrl();
  const key = randomUUID();
  const upload = async (version, attempt=key) => {
    const data = new FormData();
    data.append('registrationId',reg.id);
    for (const [key,value] of Object.entries({...input, fetusId:fetuses[0].id})) {
      if(key !== 'includeInPrint') data.append('ultrasoundImage['+key+']',value);
    }
    data.append('image',new Blob([png.buffer],{type:'image/png'}),'synthetic.png');
    return fetch(url+'/cln/ultrasound/images',{method:'POST',body:data,
      headers:{'If-Match':version,'Idempotency-Key':attempt}});
  };
  try {
    await db.coreUnitAssignment.create({data:{userId:actor,roleCode:'DOCTOR',unitId:unit.id,startsAt:new Date(Date.now()-60000)}});
    await assert.rejects(api.upsertEncounter({registrationId:reg.id,ultrasoundImage:input},actor,'DOCTOR',undefined,encounter.updatedAt.toISOString(),randomUUID(),file), /obstetri/);
    const specialtyProfession = await db.coreProfession.create({ data: { code:code(), name:'Synthetic profession',category:'MEDICAL' } });
    const specialty = await db.coreSpecialty.create({ data:{ code:'OBGYN',name:'Synthetic OB',professionId:specialtyProfession.id } });
    const profile = await db.coreStaffProfile.create({data:{userId:actor,fullName:'Synthetic doctor',profession:'DOCTOR',professionId:specialtyProfession.id}});
    const doctor = await db.coreDoctor.create({data:{staffProfileId:profile.id,specialtyId:specialty.id,code:code(),doctorType:'SPECIALIST',practiceStatus:'ACTIVE'}});
    await db.coreDoctorUnit.create({data:{doctorId:doctor.id,unitId:unit.id,startDate:new Date('2020-01-01'),createdById:actor}});
    const version = encounter.updatedAt.toISOString();
    const added = await upload(version);
    if (!added.ok) throw new Error('Upload '+added.status+' '+await added.text());
    const result = await added.json();
    assert.ok((await upload(version)).ok);
    assert.equal((await upload(version,randomUUID())).status,409);
    assert.equal(await db.clnPrivateObject.count(),5);
    await assert.rejects(write({}), /Batas citra/);
    assert.equal(await db.clnPrivateObject.count(),5);
    const doc = await db.clnClinicalDocument.findFirstOrThrow({where:{reportId:report.id,mimeType:'image/png'}});
    const path = url+'/cln/patients/'+patient.id+'/registrations/'+reg.id+'/ultrasound/'+report.id+'/images/'+doc.id;
    const retrieved = await fetch(path);
    assert.equal(retrieved.status,200);
    assert.match(retrieved.headers.get('cache-control'),/no-store/);
    assert.equal(checksum(Buffer.from(await retrieved.arrayBuffer())),checksum(png.buffer));
    const removed = await api.upsertEncounter({registrationId:reg.id,ultrasoundImage:{...input,
      action:'REMOVE',documentId:doc.id,fetusId:fetuses[0].id}},actor,'DOCTOR',undefined,result.updatedAt,randomUUID());
    encounter.updatedAt = new Date(removed.updatedAt);
    assert.equal((await fetch(path)).status,404);
    console.log('PASS multipart upload, assignment rejection, replay, stale version, private HTTP response, draft removal');
  } finally { await app.close(); scanner.close(); }
  const docs = await db.clnClinicalDocument.findMany({ where: { reportId: report.id, status:'DRAFT' }, include: { ultrasoundImage: true } });
  assert.equal(docs.length, 4);
  const first = docs[0];
  assert.equal(docs.filter(doc => doc.ultrasoundImage.fetusId === fetuses[0].id).length,2);
  assert.equal(docs.filter(doc => doc.ultrasoundImage.fetusId === fetuses[1].id).length,2);
  await assert.rejects(write({},file,randomUUID()));
  await assert.rejects(write({reportId:randomUUID()}));
  await assert.rejects(write({fetusId:randomUUID()}));
  await assert.rejects(write({sortOrder:0}));
  assert.equal(await db.clnPrivateObject.count(),5,'invalid insert must roll back private bytes');
  await assert.rejects(api.ultrasoundAccess(patient.id,reg.id,actor,'NURSE',report.id,first.id));
  console.log('PASS transactional cleanup and role denial');
  const edit = { documentId:first.id, fetusId:first.ultrasoundImage.fetusId, sortOrder:8, caption:'Synthetic' };
  await assert.rejects(write({ ...edit, action:'EDIT', fetusId:fetuses[2].id },null));
  await write({ ...edit, action:'EDIT' },null);
  const read = (patientId,actorId,docId,official=false) => api.ultrasoundAccess(patientId,reg.id,actorId,'DOCTOR',report.id,docId,official);
  const result = await read(patient.id,actor,first.id);
  assert.equal(checksum(result.content), checksum(file.buffer));
  await assert.rejects(read(randomUUID(),actor,first.id));
  await assert.rejects(read(patient.id,randomUUID(),first.id));
  await assert.rejects(api.ultrasoundAccess(patient.id,reg.id,actor,'DOCTOR',randomUUID(),first.id));
  await assert.rejects(api.ultrasoundAccess(patient.id,reg.id,actor,'DOCTOR',report.id,randomUUID()));
  await assert.rejects(read(patient.id,actor,undefined,true));
  const draft = await read(patient.id,actor);
  assert.equal(draft.report.diagnosticReport.encounter.registration.patient.fullName,'Synthetic patient');
  assert.equal(draft.report.images.at(-1).caption,'Synthetic');
  console.log('PASS scoped upload, retrieval, isolation, two images per twin, draft restoration and ordering');
  await db.clnDiagnosis.create({ data: { encounterId:encounter.id, icd10Code:'Z34.9',icd10Name:'Synthetic',diagnosisType:'PRIMARY' } });
  const sign = () => api.signEncounter(encounter.id,actor,'DOCTOR',undefined,encounter.updatedAt.toISOString());
  await assert.rejects(sign(), /draft USG/);
  const saved = await api.upsertEncounter({ registrationId:reg.id,finalizeUltrasoundId:report.id },actor,'DOCTOR',undefined,encounter.updatedAt.toISOString(),randomUUID());
  assert.equal(await db.clnClinicalDocument.count({where:{reportId:report.id,status:'FINAL'}}),4);
  console.log('PASS signing rejects open USG draft and service finalization locks included documents');
  await assert.rejects(read(patient.id,actor,undefined,true), /Profil klinik/);
  await db.coreMasterRecord.create({data:{catalog:'profile',code:'PROFILE',name:'Synthetic Clinic',details:{ address:'Synthetic address' }}});
  const official = await read(patient.id,actor,undefined,true);
  assert.equal(official.official,true);
  assert.equal(official.clinic.name,'Synthetic Clinic');
  assert.equal(official.report.diagnosticReport.verifiedBy.fullName,'Synthetic doctor');
  assert.deepEqual(official.report.images,draft.report.images);
  await assert.rejects(write({...edit,action:'REMOVE'},null));
  await assert.rejects(db.clnUltrasoundImage.update({ where:{documentId:first.id},data:{sortOrder:99} }));
  await assert.rejects(db.clnPrivateObject.delete({where:{key:first.objectKey}}));
  await api.signEncounter(encounter.id,actor,'DOCTOR',undefined,new Date(saved.updatedAt).toISOString());
  const later = await visit();
  const history = await api.getSpecialtyContext(patient.id,later.reg.id,actor,'DOCTOR');
  assert.equal(history.pregnancy.reports.find(r => r.id !== draft.report.id).images.length,0);
  assert.deepEqual(history.pregnancy.reports.find(r => r.id === draft.report.id).images,draft.report.images);
  await assert.rejects(api.ultrasoundAccess(patient.id,later.reg.id,actor,'DOCTOR',later.report.id,first.id));
  await db.coreUnitAssignment.updateMany({where:{userId:actor},data:{revokedAt:new Date()}});
  await assert.rejects(read(patient.id,actor,first.id));
  console.log('PASS unit revocation and cross-encounter document denial');
  console.log('PASS final immutability, signed encounter, stable image history across two encounters');
}
run().catch(err => { console.error(err); process.exitCode = 1; }).finally(() => db.$disconnect());
