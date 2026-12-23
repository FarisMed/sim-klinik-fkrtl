import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as engine from '../src/lib/who-growth.ts';
// Load the actual presentation module, resolving its Next.js-style import.
const exports={};
const compiled=ts.transpileModule(readFileSync(new URL('../src/lib/who-growth-display.ts',import.meta.url),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText;
new Function('exports','require',compiled)(exports,name=>{assert.equal(name,'./who-growth');return engine;});
const {growthXAxis,growthYAxis,referenceCurves,growthDisplayRows,growthSegments}=exports;
const pack={version:'1.1.0',source:'WHO anthro',tables:Object.fromEntries(engine.growthIndicators.map(({id})=>{
  const [min,max]=engine.bounds(id);
  const rows=Array.from({length:max-min+1},(_,i)=>[min+i,1,10,.1]);
  return [id,{MALE:rows,FEMALE:rows}];
}))}; // artificial test-only coefficients
const visit=(id,day,value=10)=>({id,registration:{registrationDate:'2022-01-01'},status:'SIGNED',
  vitalSigns:[{id,measuredAt:day===null?null:new Date(Date.UTC(2020,0,1+day)).toISOString(),recordedAt:'2022-01-01T00:00:00Z',
    headCircumferenceCm:value,heightCm:value,weightKg:value,heightMeasurementMethod:'RECUMBENT_LENGTH'}]});
const context=visits=>({demographics:{birthDate:'2020-01-01',gender:'MALE'},currentEncounterId:'a',visits});
test('age ticks are whole years in months, without extending WHO calculation bounds',()=>{
  const a=growthXAxis('wfa');assert.deepEqual(a.ticks.map(t=>t.label),['0','12','24','36','48','60']);
  assert.equal(a.max,1826.25);assert.equal(engine.bounds('wfa')[1],1826);
  assert.deepEqual(growthXAxis('wfl').ticks.map(t=>t.x),Array.from({length:14},(_,i)=>450+i*50));
  assert.deepEqual(growthXAxis('wfh').ticks.map(t=>t.x),Array.from({length:12},(_,i)=>650+i*50));
});
test('readable metric-specific y ticks contain all eligible values',()=>{
  assert.deepEqual(growthYAxis('wfa',[2.1,27.86,31]).ticks,[0,5,10,15,20,25,30,35]);
  assert.deepEqual(growthYAxis('lhfa',[44.2,123.86]).ticks,[40,50,60,70,80,90,100,110,120,130]);
  assert.deepEqual(growthYAxis('bmifa',[9.69,22.34]).ticks,[8,10,12,14,16,18,20,22,24]);
  assert.equal(growthYAxis('hcfa',[]),null);
});
test('every reference coordinate, including measurement convention transition, is preserved',()=>{
  const rows=pack.tables.lhfa.MALE.map(r=>r[0]===731?[731,1,9.3,.1]:r);
  const median=referenceCurves(rows).find(c=>c.z===0).points;
  assert.equal(median.length,1827);assert.deepEqual(median[730],[730,10]);assert.deepEqual(median[731],[731,9.3]);
});
test('dated rows are chronological; no recorded-at substitution, no guessed latest',()=>{
  const r=growthDisplayRows(pack,'hcfa',context([visit('late',20),visit('unknown',null),visit('early',10),visit('bad',30,100)]));
  assert.deepEqual(r.map(x=>x.id),['early','late','bad','unknown']);
  assert.equal(r[3].measuredAt,null);assert.equal(r[3].age,null);assert.ok(r[2].result.point.flagged);
  assert.deepEqual(growthSegments('hcfa',r),[]);
});
test('connect only adjacent valid observations; break at flagged, absent and repeated ages',()=>{
  const r=growthDisplayRows(pack,'hcfa',context([visit('a',10),visit('b',20),visit('c',30,100),visit('d',40),visit('e',50),visit('f',50),visit('g',60),visit('h',70,null),visit('i',80)]));
  assert.deepEqual(growthSegments('hcfa',r).map(s=>s.map(x=>x.id)),[['a','b'],['d','e'],['f','g']]);
  assert.deepEqual(growthSegments('wfl',r),[]);
});
test('break at length/height measurement transition; unknown edema remains fail-closed',()=>{
  const r=growthDisplayRows(pack,'lhfa',context([visit('a',729),visit('b',730),visit('c',731),visit('d',732)]));
  assert.deepEqual(growthSegments('lhfa',r).map(s=>s.map(x=>x.id)),[['a','b'],['c','d']]);
  const w=growthDisplayRows(pack,'wfa',context([visit('a',729,0),visit('b',730)]));
  assert.equal(w[0].raw,0);assert.equal(w[0].result.point,null);assert.match(w[1].result.reason,/edema/);
});
