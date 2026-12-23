import assert from 'node:assert/strict';
import {test} from 'node:test';
import {validReference,bounds,growthIndicators,referenceValue,zScore,lookup,ageAtMeasurement,adjustedHeight,growthPoint} from '../src/lib/who-growth.ts';
// Deliberately artificial coefficients, never a WHO data source or clinical fixture.
const tables=Object.fromEntries(growthIndicators.map(({id})=>{
  const [min,max]=bounds(id); const rows=Array.from({length:max-min+1},(_,i)=>[min+i,1,10+i/10000,.1]);
  return [id,{MALE:rows,FEMALE:rows.map(r=>[r[0],1,r[2]+1,.1])}];
}));
const pack={source:'WHO anthro',version:'1.1.0',tables};
const demo={birthDate:'2022-12-01T00:00:00.000Z',gender:'MALE'};
const vital={measuredAt:'2026-12-22T17:00:00Z',weightKg:'13.5',heightCm:95,headCircumferenceCm:49.1,heightMeasurementMethod:'STANDING_HEIGHT'};
test('complete reference grid, rejects missing/unordered/invalid coefficients',()=>{
  assert.equal(validReference(null),false);assert.equal(validReference(pack),true);
  const broken=structuredClone(pack);broken.tables.wfa.MALE.pop();assert.equal(validReference(broken),false);
  broken.tables.wfa.MALE.push([1826,1,10,0]);assert.equal(validReference(broken),false);
});
test('LMS forward inverse, log case and linear tails',()=>{
  for(const row of [[0,1,10,.1],[0,0,10,.1],[0,-1,10,.1]]) for(const z of [-3,-2,0,2,3])
    assert.ok(Math.abs(zScore(row,referenceValue(row,z),true)-z)<1e-10);
  const row=[0,-1,10,.1], hi=referenceValue(row,3),delta=hi-referenceValue(row,2);
  assert.ok(Math.abs(zScore(row,hi+delta,true)-4)<1e-10);
  assert.equal(zScore(row,0,true),null);
});
test('exact age in Jakarta dates, no recording-time fallback',()=>{
  assert.equal(ageAtMeasurement(demo.birthDate,'2022-12-01T17:00:00Z'),1);
  assert.equal(ageAtMeasurement(demo.birthDate,null),null);
  assert.equal(ageAtMeasurement('2022-02-30',vital.measuredAt),null);
  assert.equal(ageAtMeasurement(demo.birthDate,'2022-11-01T12:00:00Z'),null);
});
test('strict sex, age, measurement and oedema gating',()=>{
  assert.equal(growthPoint(pack,'wfa',demo,vital).point,null);
  assert.equal(growthPoint(pack,'wfa',demo,vital,'PRESENT').point,null);
  assert.ok(growthPoint(pack,'wfa',demo,vital,'ABSENT').point);
  assert.equal(growthPoint(pack,'wfa',{...demo,gender:'UNKNOWN'},vital,'ABSENT').point,null);
  assert.equal(growthPoint(pack,'wfa',{birthDate:'2020-01-01',gender:'MALE'},vital,'ABSENT').point,null);
  assert.equal(growthPoint(pack,'lhfa',demo,{...vital,measuredAt:null}).point,null);
  assert.equal(growthPoint(pack,'wfa',demo,{...vital,weightKg:0},'ABSENT').point,null);
});
test('posture correction, missing posture, and age branch',()=>{
  assert.equal(adjustedHeight(vital,730),95.7);
  assert.equal(adjustedHeight(vital,731),95);
  assert.equal(adjustedHeight({...vital,heightMeasurementMethod:'RECUMBENT_LENGTH'},731),94.3);
  assert.equal(adjustedHeight(vital,100),null);
  assert.equal(adjustedHeight({...vital,heightMeasurementMethod:null},1200),null);
  assert.equal(growthPoint(pack,'wfl',demo,vital,'ABSENT').point,null);
  assert.ok(growthPoint(pack,'wfh',demo,vital,'ABSENT').point);
});
test('length interpolation, no extrapolation and sex separation',()=>{
  const a=lookup(pack,'wfl','MALE',450), b=lookup(pack,'wfl','MALE',451);
  assert.ok(Math.abs(lookup(pack,'wfl','MALE',450.5)[2]-(a[2]+b[2])/2)<1e-12);
  assert.equal(lookup(pack,'wfl','MALE',449),null);
  assert.equal(lookup(pack,'wfa','MALE',2.5),null);
  assert.notEqual(lookup(pack,'wfa','FEMALE',0)[2],lookup(pack,'wfa','MALE',0)[2]);
});
