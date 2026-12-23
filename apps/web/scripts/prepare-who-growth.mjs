// Offline synthetic validation only. No database, credentials, or patient records.
// A successful run is not clinical approval. Reference artifact must not be committed.
import { mkdtempSync,readFileSync,writeFileSync,rmSync,renameSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { validReference, growthPoint, growthIndicators, adjustedHeight, WHO_REFERENCE_SHA256, WHO_ORACLE_CASES, WHO_ORACLE_COVERAGE } from '../src/lib/who-growth.ts';

const args=process.argv.slice(2);
assert.ok(args.every(x=>['--write-preview','--reset-preview'].includes(x)) && args.length<=1,'Unknown or conflicting argument');
const output=fileURLToPath(new URL('../src/lib/who-growth-reference.json',import.meta.url));
const sha=x=>createHash('sha256').update(x).digest('hex');
const replace=x=>{
  const temp=output+'.tmp';
  let created=false;
  try {writeFileSync(temp,JSON.stringify(x)+'\n',{flag:'wx'});created=true;renameSync(temp,output);}
  finally {if(created)rmSync(temp,{force:true});}
};
if(args.includes('--reset-preview')){
  replace({}); console.log('WHO preview reference reset to inactive.'); process.exit(0);
}
const dir=mkdtempSync(join(tmpdir(),'farismed-who-'));
const read=(name,columns)=>{
  const [header,...lines]=readFileSync(join(dir,name),'utf8').trim().split(/\r?\n/).map(s=>s.split('\t'));
  assert.deepEqual(header,columns,name+' header mismatch');
  return lines.map(row=>{assert.equal(row.length,header.length,name+' invalid row');return Object.fromEntries(header.map((k,i)=>[k,row[i]]));});
};
const numeric=x=>x==='NA'?null:(assert.ok(x.trim()!=='' && Number.isFinite(Number(x)),'Invalid numeric value'),Number(x));
try {
  execFileSync(process.env.FARISMED_RSCRIPT||'Rscript',['--vanilla',fileURLToPath(new URL('./export-who-growth.R',import.meta.url)),dir],{stdio:'inherit'});
  const runtime=readFileSync(join(dir,'runtime.txt'),'utf8').trim().split(/\r?\n/);
  assert.equal(runtime[0],'1.1.0');
  const pack={source:'WHO anthro',version:'1.1.0',tables:{}};
  for(const r of read('tables.tsv',['indicator','sex','x','l','m','s'])){
    assert.ok(growthIndicators.some(i=>i.id===r.indicator));
    assert.ok(['1','2'].includes(r.sex));
    const table=pack.tables[r.indicator]??={MALE:[],FEMALE:[]};
    table[r.sex==='1'?'MALE':'FEMALE'].push([r.x,r.l,r.m,r.s].map(numeric));
  }
  for(const t of Object.values(pack.tables)) for(const rows of Object.values(t)) rows.sort((a,b)=>a[0]-b[0]);
  assert.ok(validReference(pack),'Invalid or incomplete WHO source tables');
  const stats=Object.fromEntries(growthIndicators.map(({id})=>[id,{compared:0,missing:0,suppressed:0,lowFlags:0,highFlags:0,maxAbsError:0,roundingDifferences:0}]));
  const groups={}; const policies={}; const coverage=new Set();
  const cases=read('oracle.tsv',['group','sex','age','weight','height','measure','headc','oedema','id','clenhei','c9mo_flag','zwei','zlen','zwfl','zbmi','zhc','fwei','flen','fwfl','fbmi','fhc']);
  for(const [index,c] of cases.entries()){
    assert.equal(Number(c.id),index+1);
    groups[c.group]=(groups[c.group]??0)+1;
    const age=numeric(c.age), sex=c.sex==='1'?'MALE':c.sex==='2'?'FEMALE':'UNKNOWN';
    const demo={birthDate:'2020-01-01',gender:sex};
    const v={measuredAt:age===null?null:new Date(Date.UTC(2020,0,1+age,1)).toISOString(),weightKg:numeric(c.weight),
      heightCm:numeric(c.height),headCircumferenceCm:numeric(c.headc),heightMeasurementMethod:c.measure==='l'?'RECUMBENT_LENGTH':c.measure==='h'?'STANDING_HEIGHT':null};
    const oedema=c.oedema==='n'?'ABSENT':c.oedema==='y'?'PRESENT':'UNKNOWN';
    const affected=age!==null&&age/30.4375<9&&c.measure==='h';
    assert.equal(Number(c.c9mo_flag),affected?1:0,'WHO posture flag');
    if(age!==null && v.heightCm!==null && v.heightMeasurementMethod && !affected)
      assert.ok(Math.abs(adjustedHeight(v,age)-numeric(c.clenhei))<1e-8,'WHO posture conversion');
    for(const [id,col] of [['wfa','wei'],['lhfa','len'],[age!==null&&age>=731?'wfh':'wfl','wfl'],['bmifa','bmi'],['hcfa','hc']]){
      const s=stats[id], point=growthPoint(pack,id,demo,v,oedema).point;
      const expected=numeric(c['z'+col]);
      const weighted=['wfa','wfl','wfh','bmifa'].includes(id), lengthBased=['lhfa','wfl','wfh','bmifa'].includes(id);
      // Predeclared FarisMed restrictions: never infer age, posture or absence of edema.
      const policy=age===null?'unknown_age':sex==='UNKNOWN'?'unknown_sex':weighted&&oedema==='UNKNOWN'?'unknown_edema':
        lengthBased&&affected?'under9_standing':lengthBased&&!v.heightMeasurementMethod?'unknown_posture':null;
      if(policy){assert.equal(point,null,id+' '+policy);s.suppressed++;policies[policy]=(policies[policy]??0)+1;continue;}
      if(expected===null){assert.equal(point,null,id+' expected missing case '+c.id);s.missing++;continue;}
      assert.ok(point,id+' unexpected missing case '+c.id);
      const error=Math.abs(point.z-expected);
      assert.ok(error<=1e-8,id+' differs from WHO case '+c.id+': '+point.z+' vs '+expected);
      assert.equal(point.flagged,c['f'+col]==='1',id+' flag disagreement case '+c.id);
      if(point.flagged){if(point.z<0)s.lowFlags++;else s.highFlags++;}
      s.compared++;s.maxAbsError=Math.max(s.maxAbsError,error);if(error>1e-8)s.roundingDifferences++;
      if(c.group==='daily'&&['wfa','lhfa','bmifa','hcfa'].includes(id))coverage.add(id+':'+sex+':'+age);
      if(c.group===id+'_grid'||c.group===id+'_half')coverage.add(c.group+':'+sex+':'+point.x);
    }
  }
  assert.deepEqual(groups,{daily:3654,wfl_grid:1302,wfl_half:1300,wfh_grid:1102,wfh_half:1100,edges:7920,missing:648});
  const requiredCoverage=WHO_ORACLE_COVERAGE;
  assert.equal(cases.length,WHO_ORACLE_CASES);
  assert.equal(sha(JSON.stringify(pack)),WHO_REFERENCE_SHA256,'Official reference fingerprint mismatch');
  assert.equal(coverage.size,requiredCoverage,'Incomplete exhaustive coordinate coverage');
  for(const [id,s] of Object.entries(stats)){assert.ok(s.compared>0 && s.lowFlags>0 && s.highFlags>0,id+' insufficient numerical/flag coverage');}
  for(const name of ['unknown_age','unknown_sex','unknown_edema','under9_standing','unknown_posture'])assert.ok(policies[name]>0,name+' not tested');
  const validation={schema:1,status:'UAT_VERIFIED',packageVersion:runtime[0],rVersion:runtime[1],cases:cases.length,
    coverage:coverage.size,groups,stats,policies,referenceSha256:sha(JSON.stringify(pack))};
  console.log(JSON.stringify(validation,null,2));
  if(args.includes('--write-preview')){
    assert.equal(process.env.FARISMED_WHO_UAT_PREVIEW,'1','Explicit local UAT opt-in required');
    replace({...pack,validation});
    console.log('Local reference generated; set NEXT_PUBLIC_FARISMED_WHO_UAT_PREVIEW=1 and restart local web. No clinical approval.');
  }
} finally {rmSync(dir,{recursive:true,force:true});}
