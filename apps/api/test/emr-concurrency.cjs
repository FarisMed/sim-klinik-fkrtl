// Disposable CI database only. Committed synthetic fixtures are destroyed with service container.
const {PrismaClient}=require('@prisma/client');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {randomUUID}=require('node:crypto');
const {setTimeout:delay}=require('node:timers/promises');
const url=new URL(process.env.DATABASE_URL||'');
if(process.env.EMR_DISPOSABLE_TEST!=='1'||url.pathname!=='/sim_klinik_emr_concurrency_test'||!['127.0.0.1','localhost'].includes(url.hostname)||(url.searchParams.get('schema')||'public')!=='public')throw Error('Disposable concurrency database required');
const db=new PrismaClient(), other=new PrismaClient();
const results=[]; const token=randomUUID().slice(0,12); const now=new Date();
let target;
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
const code=e=>e.meta?.code||e.code||'ERROR';
async function race(name,first,second,verify,expected){
 const locked=deferred(), release=deferred(), ready=deferred();let pid;
 const a=db.$transaction(async tx=>{await tx.$executeRawUnsafe("SET LOCAL lock_timeout='8s'");await first(tx);locked.resolve();await release.promise;},{timeout:20000}).catch(e=>{locked.reject(e);throw e});
 const b=other.$transaction(async tx=>{await tx.$executeRawUnsafe("SET LOCAL lock_timeout='8s'");pid=(await tx.$queryRawUnsafe('SELECT pg_backend_pid() AS pid'))[0].pid;await locked.promise;ready.resolve();await second(tx);},{timeout:20000}).then(()=> 'OK',e=>{ready.reject(e);return code(e)});
 let blocked=false,actual;
 try{await ready.promise;for(let i=0;i<60;i++){const rows=await db.$queryRawUnsafe('SELECT cardinality(pg_blocking_pids($1::int))::int AS n',pid);if(rows[0].n>0){blocked=true;break}await delay(50)}}
 finally{release.resolve();await Promise.allSettled([a,b]);}
 try{await a;actual=await b;assert.ok(blocked,'No observed database lock contention');assert.equal(actual,expected);await verify();results.push({name,status:'PASS',blocked,actual,expected});}
 catch(e){results.push({name,status:'FAIL',blocked,actual,expected,detail:e.message});}
 console.log(JSON.stringify(results.at(-1)));
}
async function main(){
 target=(await db.$queryRawUnsafe('SELECT current_database() AS database,current_schema() AS schema'))[0];assert.equal(target.database,'sim_klinik_emr_concurrency_test');assert.equal(target.schema,'public');
 assert.equal(await db.patPatient.count(),0,'Database must be fresh');
 const role=await db.coreRole.create({data:{code:'ri-'+token,name:'Synthetic'}});
 const actor=await db.coreUser.create({data:{username:'ri-'+token,fullName:'Synthetic',passwordHash:'not-login',roleId:role.id}});
 const unit=await db.coreClinicUnit.create({data:{code:'ri-'+token,name:'Synthetic',unitType:'POLYCLINIC'}});
 const p=await db.patPatient.create({data:{mrn:token,fullName:'Synthetic',gender:'FEMALE'}});
 const reg=async n=>db.regRegistration.create({data:{registrationNumber:token+n,patientId:p.id,polyclinicId:unit.id,practitionerId:actor.id,registrationDate:now}});
 const enc=async n=>{const r=await reg(n);return db.clnEncounter.create({data:{encounterNumber:token+n,registrationId:r.id,practitionerId:actor.id}})};
 const ep=await db.clnPregnancyEpisode.create({data:{patientId:p.id,status:'ACTIVE',verificationStatus:'VERIFIED',createdById:actor.id}});
 const dating=()=>[randomUUID(),ep.id,actor.id];
 const insertDating=(tx)=>tx.$executeRawUnsafe("INSERT INTO cln_pregnancy_datings(id,pregnancy_episode_id,method,reference_date,estimated_due_date,status,is_current,verified_by_id,verified_at,created_by_id) VALUES ($1,$2,'SYNTHETIC',CURRENT_DATE,CURRENT_DATE,'APPROVED',true,$3,now(),$3)",...dating());
 await race('RI-16c simultaneous current dating',insertDating,insertDating,async()=>assert.equal(await db.clnPregnancyDating.count({where:{pregnancyEpisodeId:ep.id,isCurrent:true}}),1),'23505');
 const e=await enc('soap');
 await race('RI-16d sign versus diagnosis insert',tx=>tx.clnEncounter.update({where:{id:e.id},data:{status:'SIGNED',signedAt:now,signedBy:actor.id}}),tx=>tx.$executeRawUnsafe("INSERT INTO cln_diagnoses(id,encounter_id,icd10_code,icd10_name) VALUES ($1,$2,'TEST','Synthetic')",randomUUID(),e.id),async()=>{assert.equal((await db.clnEncounter.findUnique({where:{id:e.id}})).status,'SIGNED');assert.equal(await db.clnDiagnosis.count({where:{encounterId:e.id}}),0)},'23514');
 const er=await enc('report');
 const report=await db.clnDiagnosticReport.create({data:{encounterId:er.id,reportType:'LAB',title:'Synthetic',status:'DRAFT',createdById:actor.id}});
 await race('RI-16e final report versus late result',tx=>tx.clnDiagnosticReport.update({where:{id:report.id},data:{status:'FINAL',verifiedAt:now,verifiedById:actor.id}}),tx=>tx.$executeRawUnsafe("INSERT INTO cln_diagnostic_results(id,report_id,result_name,created_by_id) VALUES ($1,$2,'Synthetic',$3)",randomUUID(),report.id,actor.id),async()=>assert.equal(await db.clnDiagnosticResult.count({where:{reportId:report.id}}),0),'23514');
}
main().catch(e=>{results.push({name:'HARNESS',status:'FAIL',detail:e.message});}).finally(async()=>{fs.writeFileSync('emr-concurrency-result.json',JSON.stringify({target,results,passed:results.filter(x=>x.status==='PASS').length,failed:results.filter(x=>x.status==='FAIL').length},null,2));await Promise.all([db.$disconnect(),other.$disconnect()]);if(results.length!==3||results.some(x=>x.status!=='PASS'))process.exitCode=1});
