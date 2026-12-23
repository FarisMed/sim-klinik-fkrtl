import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {allowUatPreview,verifiedPreviewPack,validReference,WHO_REFERENCE_SHA256,WHO_ORACLE_CASES,WHO_ORACLE_COVERAGE,
  ageAtMeasurement,growthPoint} from '../src/lib/who-growth.ts';

const artifact=JSON.parse(readFileSync(new URL('../src/lib/who-growth-reference.json',import.meta.url),'utf8'));
test('explicit activation, local host and server-verified synthetic context are all mandatory',()=>{
  for(const host of ['localhost','127.0.0.1','[::1]'])assert.equal(allowUatPreview('1',host,true),true);
  for(const host of ['0.0.0.0','localhost.example.com','192.168.1.2','farismed.example',''])assert.equal(allowUatPreview('1',host,true),false);
  for(const flag of [undefined,'0','true',true,1])assert.equal(allowUatPreview(flag,'localhost',true),false);
  for(const synthetic of [undefined,false,null,'true',1])assert.equal(allowUatPreview('1','localhost',synthetic),false);
});
test('missing or falsely labelled reference stays inactive',async()=>{
  for(const value of [null,{}, {source:'WHO anthro',version:'1.1.0',tables:{},validation:{status:'UAT_VERIFIED'}}])
    assert.equal(await verifiedPreviewPack(value),null);
});
test('invalid local calendar date does not normalize to a growth age',()=>{
  for(const timestamp of ['2024-02-30T00:00:00Z','2024-04-31T00:00:00+07:00','2024-01-01T00:00:00','2024-01-01T99:00:00Z'])
    assert.equal(ageAtMeasurement('2020-01-01',timestamp),null);
  assert.ok(ageAtMeasurement('2020-01-01','2024-02-29T00:00:00+07:00')!==null);
});
test('local artifact is either inactive or matches the independently validated official fingerprint',async()=>{
  if(!Object.keys(artifact).length){
    assert.notEqual(process.env.FARISMED_WHO_REQUIRE_REFERENCE,'1','Generated local reference required');
    assert.equal(await verifiedPreviewPack(artifact),null);
    return;
  }
  assert.ok(await verifiedPreviewPack(artifact));
  const altered=structuredClone(artifact);altered.tables.wfa.MALE[0][2]+=.001;
  assert.equal(validReference(altered),true);assert.equal(await verifiedPreviewPack(altered),null);
  const noManifest=structuredClone(artifact);delete noManifest.validation;
  assert.equal(await verifiedPreviewPack(noManifest),null);
  const forged=structuredClone(artifact);forged.validation.referenceSha256='a'.repeat(64);
  assert.equal(await verifiedPreviewPack(forged),null);
  assert.equal(artifact.validation.referenceSha256,WHO_REFERENCE_SHA256);
  assert.equal(artifact.validation.cases,WHO_ORACLE_CASES);
  assert.equal(artifact.validation.coverage,WHO_ORACLE_COVERAGE);
  // Independently observed anthro 1.1.0 synthetic case, no patient data.
  const demo={birthDate:'2020-01-01',gender:'MALE'};
  const v={measuredAt:new Date(Date.UTC(2020,0,501)).toISOString(),weightKg:9,heightCm:75,headCircumferenceCm:44,heightMeasurementMethod:'RECUMBENT_LENGTH'};
  for(const [id,z] of [['wfa',-1.49],['lhfa',-2.17],['wfl',-.66],['bmifa',-.23],['hcfa',-2.35]])
    assert.equal(growthPoint(artifact,id,demo,v,'ABSENT').point.z,z);
  for(const id of ['wfa','wfl','bmifa'])assert.equal(growthPoint(artifact,id,demo,v).point,null);
});
