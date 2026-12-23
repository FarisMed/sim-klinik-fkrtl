// Presentation only: never changes eligibility, reference coordinates or Z-scores.
import {ageAtMeasurement, bounds, growthPoint, referenceValue, type GrowthIndicator, type LMS, type ReferencePack} from './who-growth';
import type {PediatricContext} from './cln-api';

export const fmtGrowth = (n:number) => n.toLocaleString('id-ID',{maximumFractionDigits:2});
export const lengthAxis = (id:GrowthIndicator) => id==='wfl'||id==='wfh';
export const transitionGuide = (id:GrowthIndicator) => id==='lhfa'||id==='bmifa';
export function growthXAxis(id:GrowthIndicator) {
  const [min,last]=bounds(id);
  const max=lengthAxis(id)?last:60*30.4375;
  const ticks=lengthAxis(id)
    ? Array.from({length:(last-min)/50+1},(_,i)=>({x:min+i*50,label:fmtGrowth((min+i*50)/10)}))
    : [0,12,24,36,48,60].map(m=>({x:m*30.4375,label:String(m)}));
  return {min,max,ticks};
}
export function growthYAxis(id:GrowthIndicator, values:number[]) {
  const finite=values.filter(Number.isFinite);
  if(!finite.length)return null;
  const low=Math.min(...finite), high=Math.max(...finite);
  let step=id==='lhfa'?10:id==='bmifa'?2:5;
  while((high-low)/step>12)step*=2;
  const min=Math.max(0,Math.floor(low/step)*step);
  const max=Math.max(min+step,Math.ceil(high/step)*step);
  return {min,max,ticks:Array.from({length:(max-min)/step+1},(_,i)=>min+i*step)};
}
export const referenceCurves=(rows:LMS[])=>[-3,-2,0,2,3].map(z=>({
  z,points:rows.map(row=>[row[0],referenceValue(row,z)] as const)
}));
const rawNumber=(value:unknown):number|null=>{
  if(typeof value!=='number'&&(typeof value!=='string'||!/^\d+(\.\d+)?$/.test(value.trim())))return null;
  const n=Number(value);return Number.isFinite(n)&&n>=0?n:null;
};
export const growthDate=(instant:string)=>new Intl.DateTimeFormat('id-ID',{
  timeZone:'Asia/Jakarta',day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
}).format(new Date(instant));
export const growthAge=(days:number)=>fmtGrowth(days/30.4375)+' bl ('+days+' hr)';
export function growthDisplayRows(pack:ReferencePack,id:GrowthIndicator,data:PediatricContext) {
  const demo=data.demographics;
  if(!demo)return [];
  return data.visits.map(visit=>{
    const v=visit.vitalSigns[0];
    const age=v?ageAtMeasurement(demo.birthDate,v.measuredAt):null;
    const measuredAt=age!==null?v.measuredAt:null;
    const result=v?growthPoint(pack,id,demo,v):{point:null,reason:'Belum ada pengukuran.'};
    const raw=v?rawNumber(id==='lhfa'?v.heightCm:id==='hcfa'?v.headCircumferenceCm:id==='bmifa'?null:v.weightKg):null;
    const method=v?.heightMeasurementMethod==='RECUMBENT_LENGTH'?'Panjang telentang':
      v?.heightMeasurementMethod==='STANDING_HEIGHT'?'Tinggi berdiri':'Metode panjang/tinggi belum tercatat';
    return {id:visit.id,visit,v,age,measuredAt,result,raw,method};
  }).sort((a,b)=>(a.measuredAt?Date.parse(a.measuredAt):Infinity)-(b.measuredAt?Date.parse(b.measuredAt):Infinity)||a.id.localeCompare(b.id));
}
export type GrowthDisplayRow=ReturnType<typeof growthDisplayRows>[number];
export function growthSegments(id:GrowthIndicator,rows:GrowthDisplayRow[]) {
  // An undated record cannot reliably be placed between dated observations.
  // Do not imply uninterrupted progress across unknown or excluded data.
  if(lengthAxis(id)||rows.some(r=>!r.measuredAt))return [];
  const segments:GrowthDisplayRow[][]=[];
  let run:GrowthDisplayRow[]=[];
  const flush=()=>{if(run.length>1)segments.push(run);run=[];};
  for(const r of rows){
    const p=r.result.point;
    if(!p||p.flagged){flush();continue;}
    const prev=run[run.length-1]?.result.point;
    if(prev&&(p.x<=prev.x||(transitionGuide(id)&&prev.age<731&&p.age>=731)))flush();
    run.push(r);
  }
  flush();return segments;
}
