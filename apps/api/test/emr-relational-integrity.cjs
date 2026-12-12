// EMR-02.WP06A.2 — synthetic transactional tests, no persistent fixtures.
const { PrismaClient } = require('@prisma/client');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const allowed = ['sim_klinik_emr_validation','sim_klinik_emr_ri_ci'];
const url = new URL(process.env.DATABASE_URL || '');
if (!allowed.includes(decodeURIComponent(url.pathname.slice(1))) || !['localhost','127.0.0.1','::1','[::1]'].includes(url.hostname) || (url.searchParams.get('schema') || 'public') !== 'public') throw Error('Refusing non-isolated database');
const prisma = new PrismaClient();
const results = [];
const rollback = new Error('INTENTIONAL_FIXTURE_ROLLBACK');
const token = randomUUID().slice(0,12);
const id = x => 'ri-'+token+'-'+x;
const now = new Date();
const day = new Date('2026-12-01T00:00:00Z');
let target;
async function main(){
 target = (await prisma.$queryRaw`SELECT current_database() AS database, current_schema() AS schema`)[0];
 if(!allowed.includes(target.database)||target.schema!=='public') throw Error('Unexpected actual database');
 const migration = await prisma.$queryRaw`SELECT migration_name FROM public._prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL AND migration_name='20261212120000_emr_clinical_data'`;
 assert.equal(migration.length,1,'EMR migration missing');
 try {
 await prisma.$transaction(async tx=>{
   const run=async (name,fn,expected=null)=>{
     await tx.$executeRawUnsafe('SAVEPOINT ri_case');
     let err=null;
     try { await fn(); } catch(e){err=e;}
     if(err) await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT ri_case');
     await tx.$executeRawUnsafe('RELEASE SAVEPOINT ri_case');
     const actual=err?(err.meta?.code||err.code||'ERROR'):'OK';
     const ok=expected?expected.includes(actual):!err;
     results.push({case:name,status:ok?'PASS':'FAIL',expected:expected||'OK',actual,detail:err?String(err.message).slice(0,600):undefined});
     console.log((ok?'PASS ':'FAIL ')+name+' '+actual);
     return ok;
   };
   // Raw SQL used for rejection tests to inspect actual SQLSTATE, not just ORM validation.
   const q=(sql,...args)=>tx.$executeRawUnsafe(sql,...args);
   const neg=(name,fn,codes=['23514'])=>run(name,fn,codes);
   const pos=(name,fn)=>run(name,fn);
   const role=await tx.coreRole.create({data:{code:id('role'),name:'Synthetic RI role'}});
   const actor=await tx.coreUser.create({data:{username:id('actor'),fullName:'Synthetic RI actor',passwordHash:'not-a-login-hash',roleId:role.id,isDummy:true}});
   const unit=await tx.coreClinicUnit.create({data:{code:id('unit'),name:'Synthetic RI unit',unitType:'POLYCLINIC'}});
   const patient=async (suffix,gender)=>tx.patPatient.create({data:{id:id(suffix),mrn:token+suffix,fullName:'Synthetic RI '+suffix,gender,isDummy:true}});
   const a=await patient('a','FEMALE'), b=await patient('b','FEMALE'), child=await patient('c','MALE');
   const register=async(p,s)=>tx.regRegistration.create({data:{id:id('r'+s),registrationNumber:id('r'+s),patientId:p.id,polyclinicId:unit.id,practitionerId:actor.id,registrationDate:day,isDummy:true}});
   const ra=await register(a,'a'), rb=await register(b,'b'), rc=await register(child,'c');
   const encounter=async(r,s)=>tx.clnEncounter.create({data:{id:id('e'+s),encounterNumber:id('e'+s),registrationId:r.id,practitionerId:actor.id,isDummy:true,subjective:'Synthetic draft'}});
   const ea=await encounter(ra,'a'),eb=await encounter(rb,'b'),ec=await encounter(rc,'c');
   const audit={createdById:actor.id};
   const review={id:id('review'),patientId:a.id,encounterId:ea.id,status:'UNKNOWN',reviewedAt:now,...audit};
   await pos('RI-05a same patient allergy review',()=>tx.clnAllergyReview.create({data:review}));
   await neg('RI-01 duplicate primary key',()=>q('INSERT INTO cln_allergy_reviews(id,patient_id,status,reviewed_at,created_by_id) VALUES ($1,$2,\'UNKNOWN\',now(),$3)',review.id,a.id,actor.id),['23505']);
   await neg('RI-02 nonexistent actor FK',()=>q('INSERT INTO cln_allergy_reviews(id,patient_id,status,reviewed_at,created_by_id) VALUES ($1,$2,\'UNKNOWN\',now(),$3)',id('badfk'),a.id,id('missing')),['23503']);
   await neg('RI-04 invalid allergy status',()=>q('INSERT INTO cln_allergy_reviews(id,patient_id,status,reviewed_at,created_by_id) VALUES ($1,$2,\'INVALID\',now(),$3)',id('badstatus'),a.id,actor.id));
   await neg('RI-05b cross patient allergy review',()=>q('INSERT INTO cln_allergy_reviews(id,patient_id,encounter_id,status,reviewed_at,created_by_id) VALUES ($1,$2,$3,\'UNKNOWN\',now(),$4)',id('cross'),a.id,eb.id,actor.id));
   const ep=await tx.clnPregnancyEpisode.create({data:{patientId:a.id,status:'ACTIVE',verificationStatus:'VERIFIED',...audit}});
   const epb=await tx.clnPregnancyEpisode.create({data:{patientId:b.id,status:'ACTIVE',verificationStatus:'VERIFIED',...audit}});
   await pos('RI-06a same patient pregnancy',()=>tx.clnEncounter.update({where:{id:ea.id},data:{pregnancyEpisodeId:ep.id}}));
   await neg('RI-06b cross patient pregnancy',()=>q('UPDATE cln_encounters SET pregnancy_episode_id=$1 WHERE id=$2',ep.id,eb.id));
   await tx.clnEncounter.update({where:{id:eb.id},data:{pregnancyEpisodeId:epb.id}});
   const dating={pregnancyEpisodeId:ep.id,sourceEncounterId:ea.id,method:'SYNTHETIC',referenceDate:day,estimatedDueDate:new Date('2027-06-01'),status:'APPROVED',isCurrent:true,verifiedById:actor.id,verifiedAt:now,...audit};
   await pos('RI-03a current dating',()=>tx.clnPregnancyDating.create({data:dating}));
   await neg('RI-03b duplicate current dating',()=>q("INSERT INTO cln_pregnancy_datings(id,pregnancy_episode_id,method,reference_date,estimated_due_date,status,is_current,verified_by_id,verified_at,created_by_id) VALUES ($1,$2,'SYNTHETIC',CURRENT_DATE,CURRENT_DATE,'APPROVED',true,$3,now(),$3)",id('dupdate'),ep.id,actor.id),['23505']);
   const fa=await tx.clnFetus.create({data:{pregnancyEpisodeId:ep.id,fetusNumber:1,status:'ACTIVE',...audit}});
   const fb=await tx.clnFetus.create({data:{pregnancyEpisodeId:epb.id,fetusNumber:1,status:'ACTIVE',...audit}});
   await pos('RI-07a fetal assessment',()=>tx.clnFetalAssessment.create({data:{encounterId:ea.id,fetusId:fa.id,assessedAt:now,...audit}}));
   await neg('RI-07b cross episode fetal assessment',()=>q('INSERT INTO cln_fetal_assessments(id,encounter_id,fetus_id,assessed_at,created_by_id) VALUES ($1,$2,$3,now(),$4)',id('badfetus'),ea.id,fb.id,actor.id));
   const report=await tx.clnDiagnosticReport.create({data:{encounterId:ea.id,reportType:'USG',title:'Synthetic USG',status:'DRAFT',...audit}});
   const usg=await tx.clnUltrasoundReport.create({data:{diagnosticReportId:report.id,examType:'SYNTHETIC',...audit}});
   await pos('RI-07c same episode biometry',()=>tx.clnFetalBiometry.create({data:{ultrasoundReportId:usg.id,fetusId:fa.id,measuredAt:now,...audit}}));
   await neg('RI-07d cross episode biometry',()=>q('INSERT INTO cln_fetal_biometries(id,ultrasound_report_id,fetus_id,measured_at,created_by_id) VALUES ($1,$2,$3,now(),$4)',id('badbio'),usg.id,fb.id,actor.id));
   const mother=await tx.patPatientRelatedPerson.create({data:{patientId:child.id,relatedPatientId:a.id,relationship:'MOTHER',fullName:'Synthetic mother',isEmergencyContact:false,isLegalGuardian:true}});
   await neg('RI-08a wrong fetus mother',()=>q("INSERT INTO cln_birth_histories(id,patient_id,maternal_related_person_id,fetus_id,source,verification_status,created_by_id) VALUES ($1,$2,$3::uuid,$4,'SYNTHETIC','UNVERIFIED',$5)",id('badbirth'),child.id,mother.id,fb.id,actor.id));
   await pos('RI-08b mother child link',()=>tx.clnBirthHistory.create({data:{patientId:child.id,maternalRelatedPersonId:mother.id,fetusId:fa.id,source:'SYNTHETIC',verificationStatus:'UNVERIFIED',...audit}}));
   const vital=await tx.clnVitalSign.create({data:{encounterId:ec.id,weightKg:5,heightCm:55,recordedBy:actor.id}});
   const growth=await tx.clnGrowthAssessment.create({data:{vitalSignId:vital.id,referenceName:'SYNTHETIC',referenceVersion:'test',algorithmVersion:'test',sexForReference:'MALE',ageDays:30,calculatedAt:now,...audit}});
   await pos('RI-09a growth indicator source',()=>tx.clnGrowthIndicator.create({data:{growthAssessmentId:growth.id,indicator:'WFA',zScore:0,percentile:50,...audit}}));
   await neg('RI-09b referenced measurement immutable',()=>q('UPDATE cln_vital_signs SET weight_kg=6 WHERE id=$1',vital.id));
   await neg('RI-09c invalid percentile',()=>q("INSERT INTO cln_growth_indicators(id,growth_assessment_id,indicator,percentile,created_by_id) VALUES ($1,$2,'BAD',101,$3)",id('badpct'),growth.id,actor.id));
   await pos('RI-10a correct consent guardian',()=>tx.clnConsent.create({data:{patientId:child.id,encounterId:ec.id,relatedPersonId:mother.id,consentType:'GENERAL',templateVersion:'test',decision:'ACCEPTED',signerCapacity:'GUARDIAN',decidedAt:now,...audit}}));
   await neg('RI-10b wrong guardian',()=>q("INSERT INTO cln_consents(id,patient_id,encounter_id,related_person_id,consent_type,template_version,decision,signer_capacity,decided_at,created_by_id) VALUES ($1,$2,$3,$4::uuid,'GENERAL','test','ACCEPTED','GUARDIAN',now(),$5)",id('badconsent'),a.id,ea.id,mother.id,actor.id));
   const payer=await tx.corePayer.create({data:{code:id('payer'),name:'Synthetic insurer',payerType:'INSURANCE',createdById:actor.id}});
   const coverage=await tx.patPatientCoverage.create({data:{patientId:a.id,payerId:payer.id,memberNumber:'SYNTHETIC'}});
   await pos('RI-11a correct coverage',()=>tx.regRegistration.update({where:{id:ra.id},data:{patientCoverageId:coverage.id}}));
   await neg('RI-11b wrong coverage patient',()=>q('UPDATE reg_registrations SET patient_coverage_id=$1::uuid WHERE id=$2',coverage.id,rb.id));
   await pos('RI-12a finalize SOAP',()=>tx.clnEncounter.update({where:{id:ea.id},data:{status:'SIGNED',signedAt:now,signedBy:actor.id}}));
   await neg('RI-12b signed SOAP immutable',()=>q("UPDATE cln_encounters SET subjective='changed' WHERE id=$1",ea.id));
   await neg('RI-12c signed diagnosis insertion',()=>q("INSERT INTO cln_diagnoses(id,encounter_id,icd10_code,icd10_name) VALUES ($1,$2,'TEST','Synthetic')",id('badDx'),ea.id));
   const addendum=await tx.clnAddendum.create({data:{encounterId:ea.id,reason:'Synthetic correction',addendumNote:'Synthetic',createdBy:actor.id}});
   await pos('RI-13a additive amendment',()=>tx.clnEncounter.update({where:{id:ea.id},data:{status:'AMENDED',updatedBy:actor.id}}));
   await neg('RI-13b addendum immutable',()=>q("UPDATE cln_addendums SET addendum_note='changed' WHERE id=$1",addendum.id));
   await neg('RI-14a signed encounter deletion',()=>q('DELETE FROM cln_encounters WHERE id=$1',ea.id));
   await neg('RI-14b clinical leaf deletion',()=>q('DELETE FROM cln_allergy_reviews WHERE id=$1',review.id));
   await pos('RI-15a report finalize',()=>tx.clnDiagnosticReport.update({where:{id:report.id},data:{status:'FINAL',verifiedById:actor.id,verifiedAt:now}}));
   await neg('RI-15b final report update',()=>q("UPDATE cln_diagnostic_reports SET conclusion='changed' WHERE id=$1",report.id));
   await neg('RI-15c final report child insertion',()=>q("INSERT INTO cln_diagnostic_results(id,report_id,result_name,created_by_id) VALUES ($1,$2,'Synthetic',$3)",id('lateResult'),report.id,actor.id));
   await neg('RI-16a parent reassign',()=>q('UPDATE reg_registrations SET patient_id=$1 WHERE id=$2',b.id,ra.id));
   await pos('RI-17a existing draft SOAP update',()=>tx.clnEncounter.update({where:{id:eb.id},data:{subjective:'Synthetic updated draft'}}));
   await pos('RI-17b existing TTV write',()=>tx.clnVitalSign.create({data:{encounterId:eb.id,recordedBy:actor.id,weightKg:60}}));
   // Rollback even on success; fixtures never persist.
   throw rollback;
 },{timeout:120000,maxWait:10000});
 }catch(e){if(e!==rollback)throw e;}
 const remaining=await prisma.patPatient.count({where:{id:{in:[id('a'),id('b'),id('c')]}}});
 assert.equal(remaining,0,'fixture rollback failed');
 results.push({case:'RI-16b fixture rollback',status:'PASS',actual:'0 remaining'});
}
main().catch(e=>{results.push({case:'HARNESS',status:'FAIL',detail:String(e.message).slice(0,1000)});console.error(e.message);}).finally(async()=>{
 const report={generatedAt:new Date().toISOString(),target,results,pending:['RI-16 concurrent multi-session transactions','RI-17 complete API, pharmacy, billing, BPJS regression'],passed:results.filter(x=>x.status==='PASS').length,failed:results.filter(x=>x.status==='FAIL').length};
 fs.writeFileSync('emr-relational-integrity-result.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify({passed:report.passed,failed:report.failed,pending:report.pending},null,2));
 await prisma.$disconnect();
 if(report.failed||!report.passed)process.exitCode=1;
});
