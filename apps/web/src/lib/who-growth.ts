// Read-only WHO reference preview. No interpretation, persistence or cross-visit composition.
// Clinical use requires independent verification and approval of the reference package.
export const growthIndicators = [
  { id: 'wfa', label: 'BB/U · Berat badan menurut umur', unit: 'kg' },
  { id: 'lhfa', label: 'PB/TB/U · Panjang/tinggi menurut umur', unit: 'cm' },
  { id: 'wfl', label: 'BB/PB · Berat badan menurut panjang', unit: 'kg' },
  { id: 'wfh', label: 'BB/TB · Berat badan menurut tinggi', unit: 'kg' },
  { id: 'bmifa', label: 'IMT/U · Indeks massa tubuh menurut umur', unit: 'kg/m²' },
  { id: 'hcfa', label: 'LK/U · Lingkar kepala menurut umur', unit: 'cm' },
] as const;
export type GrowthIndicator = typeof growthIndicators[number]['id'];
export type Sex = 'MALE' | 'FEMALE';
export type LMS = readonly [number, number, number, number]; // x, L, M, S
export type ReferencePack = {
  version: string;
  source: 'WHO anthro';
  tables: Record<GrowthIndicator, Record<Sex, LMS[]>>;
};
// Canonical JSON SHA-256 obtained from the official CRAN anthro 1.1.0
// oracle run (17,026 synthetic cases; 19,420 covered coordinates).
export const WHO_REFERENCE_SHA256 = '367fe8919a2fe790bb749817943309e5a35e0b7baed5d1544ef461b6950241ca';
export const WHO_ORACLE_CASES = 17026;
export const WHO_ORACLE_COVERAGE = 19420;
export function allowUatPreview(flag: unknown, hostname: string, synthetic: unknown): boolean {
  return flag === '1' && synthetic === true && ['localhost','127.0.0.1','[::1]'].includes(hostname);
}
export async function verifiedPreviewPack(value: unknown): Promise<ReferencePack | null> {
  if (!validReference(value)) return null;
  const artifact = value as ReferencePack & {validation?: Record<string,unknown>};
  const v = artifact.validation;
  if (v?.schema !== 1 || v.status !== 'UAT_VERIFIED' || v.packageVersion !== '1.1.0' ||
      v.cases !== WHO_ORACLE_CASES || v.coverage !== WHO_ORACLE_COVERAGE ||
      v.referenceSha256 !== WHO_REFERENCE_SHA256) return null;
  try {
    const canonical = JSON.stringify({source:artifact.source,version:artifact.version,tables:artifact.tables});
    const digest = await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical));
    const sha = Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
    return sha === WHO_REFERENCE_SHA256 ? artifact : null;
  } catch { return null; }
}
export const MAX_AGE_DAYS = 1826; // < 60 months using 30.4375 days/month.
export const bounds = (id: GrowthIndicator): [number, number, number] =>
  id === 'wfl' ? [450,1100,1] : id === 'wfh' ? [650,1200,1] : [0,MAX_AGE_DAYS,1];
// Length/height coordinate stored as integer tenths of a centimetre.
export function validReference(value: unknown): value is ReferencePack {
  if (!value || typeof value !== 'object') return false;
  const p = value as ReferencePack;
  if (p.source !== 'WHO anthro' || p.version !== '1.1.0') return false;
  return growthIndicators.every(({id}) => (['MALE','FEMALE'] as const).every(sex => {
    const [min,max,step] = bounds(id);
    const rows = p.tables?.[id]?.[sex];
    return Array.isArray(rows) && rows.length === (max-min)/step+1 && rows.every((r,i) =>
      Array.isArray(r) && r.length === 4 && r.every(Number.isFinite) && r[0] === min+i*step && r[2]>0 && r[3]>0 &&
      1 - Math.abs(3*r[1]*r[3]) > 0);
  }));
}
export function referenceValue(row: LMS, z: number): number {
  const [,l,m,s] = row;
  return l === 0 ? m*Math.exp(s*z) : m*Math.pow(1+l*s*z,1/l);
}
export function zScore(row: LMS, value: number, adjusted: boolean): number | null {
  if (!Number.isFinite(value) || value <= 0) return null;
  const [,l,m,s] = row;
  const z = l === 0 ? Math.log(value/m)/s : Math.expm1(l*Math.log(value/m))/(l*s);
  const lo=referenceValue(row,-3), hi=referenceValue(row,3);
  const result = adjusted && value>hi ? 3+(value-hi)/(hi-referenceValue(row,2))
    : adjusted && value<lo ? -3+(value-lo)/(referenceValue(row,-2)-lo) : z;
  return Number.isFinite(result) ? result : null;
}
export function lookup(pack: ReferencePack, id: GrowthIndicator, sex: Sex, x: number): LMS | null {
  const [min,max] = bounds(id);
  if (!Number.isFinite(x) || x<min || x>max) return null;
  const rows=pack.tables[id][sex], offset=x-min, lo=Math.floor(offset);
  const a=rows[lo], b=rows[Math.ceil(offset)];
  if (!a || !b) return null;
  if (a===b) return a;
  if (id!=='wfl' && id!=='wfh') return null;
  const t=offset-lo;
  return [x,a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2]),a[3]+t*(b[3]-a[3])];
}
function dateDay(s: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d=Date.parse(s+'T00:00:00Z');
  return Number.isFinite(d) && new Date(d).toISOString().slice(0,10)===s ? d/86400000 : null;
}
export function ageAtMeasurement(birth: string | null | undefined, measured: string | null | undefined): number | null {
  if (!birth || !measured || !/^\d{4}-\d{2}-\d{2}(?:T00:00:00(?:\.000)?Z)?$/.test(birth) ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(measured) || dateDay(measured.slice(0,10))===null || !Number.isFinite(Date.parse(measured))) return null;
  const b=dateDay(birth.slice(0,10));
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'})
    .formatToParts(new Date(measured));
  const part=(t:string)=>parts.find(p=>p.type===t)?.value;
  const m=dateDay(part('year')+'-'+part('month')+'-'+part('day'));
  return b===null || m===null || m<b ? null : m-b;
}
export type GrowthObservation = {
  measuredAt: string | null; weightKg: unknown; heightCm: unknown; headCircumferenceCm: unknown;
  heightMeasurementMethod: string | null;
};
function positive(v: unknown): number | null {
  if (typeof v!=='number' && (typeof v!=='string' || !/^\d+(\.\d+)?$/.test(v.trim()))) return null;
  const n=Number(v); return Number.isFinite(n) && n>0 ? n : null;
}
export function adjustedHeight(v: GrowthObservation, age: number): number | null {
  const h=positive(v.heightCm);
  if (h===null) return null;
  const method=v.heightMeasurementMethod;
  if (method!=='RECUMBENT_LENGTH' && method!=='STANDING_HEIGHT') return null;
  if (method==='STANDING_HEIGHT' && age/30.4375<9) return null;
  return age<731 && method==='STANDING_HEIGHT' ? h+0.7 : age>=731 && method==='RECUMBENT_LENGTH' ? h-0.7 : h;
}
export type GrowthPoint = { x: number; value: number; z: number; flagged: boolean; age: number };
export function growthPoint(pack: ReferencePack, id: GrowthIndicator, demographics: {birthDate:string|null;gender:string}, vital: GrowthObservation,
  // Explicit absence of oedema is required for weight-based clinical previews.
  oedema: 'ABSENT' | 'PRESENT' | 'UNKNOWN' = 'UNKNOWN'): {point:GrowthPoint|null;reason:string|null} {
  const unavailable=(reason:string)=>({point:null,reason});
  const sex=demographics.gender;
  if (sex!=='MALE' && sex!=='FEMALE') return unavailable('Jenis kelamin referensi tidak tersedia.');
  const age=ageAtMeasurement(demographics.birthDate,vital.measuredAt);
  if (age===null) return unavailable('Tanggal lahir atau waktu ukur belum terverifikasi.');
  if (age>MAX_AGE_DAYS) return unavailable('Di luar cakupan WHO anak di bawah 5 tahun.');
  const weight=positive(vital.weightKg), height=adjustedHeight(vital,age);
  const weighted=id==='wfa'||id==='wfl'||id==='wfh'||id==='bmifa';
  if (weighted && oedema!=='ABSENT') return unavailable('Status edema belum dikonfirmasi tidak ada.');
  if (id==='wfl' && age>=731 || id==='wfh' && age<731) return unavailable('Indikator tidak sesuai kelompok usia pengukuran.');
  const x=id==='wfl'||id==='wfh' ? height===null?null:Number((height*10).toFixed(6)) : age;
  const value=id==='lhfa'?height:id==='hcfa'?positive(vital.headCircumferenceCm):id==='bmifa'?
    weight===null||height===null?null:weight/((height/100)**2):weight;
  if (x===null||value===null) return unavailable('Pengukuran atau metode panjang/tinggi belum lengkap.');
  const row=lookup(pack,id,sex,x);
  if (!row) return unavailable('Di luar rentang tabel referensi.');
  const z=zScore(row,value,weighted);
  if(z===null) return unavailable('Z-score tidak dapat dihitung.');
  const rounded=Number(z.toFixed(2));
  return {point:{x,value,z:rounded,age,flagged: id==='wfa'?rounded < -6||rounded>5:Math.abs(rounded)>(id==='lhfa'?6:5)},reason:null};
}
