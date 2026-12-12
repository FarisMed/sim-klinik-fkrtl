'use client';
import type { QueueItem } from '../lib/reg-api';
import type { ClinicalSummary, EncounterItem } from '../lib/cln-api';
function ageAtVisit(birth:string|null|undefined,visit:string){
 if(!birth)return 'Umur belum tersedia';
 const b=new Date(birth.slice(0,10)+'T00:00:00Z'),v=new Date(visit.slice(0,10)+'T00:00:00Z');
 if(!Number.isFinite(+b)||!Number.isFinite(+v)||b>v)return 'Umur belum tersedia';
 let months=(v.getUTCFullYear()-b.getUTCFullYear())*12+v.getUTCMonth()-b.getUTCMonth();
 if(v.getUTCDate()<b.getUTCDate())months--;
 const anchor=new Date(b);anchor.setUTCDate(1);anchor.setUTCMonth(anchor.getUTCMonth()+months);
 const last=new Date(Date.UTC(anchor.getUTCFullYear(),anchor.getUTCMonth()+1,0)).getUTCDate();
 anchor.setUTCDate(Math.min(b.getUTCDate(),last));
 const days=Math.floor((+v-+anchor)/86400000);
 return [months>=12?Math.floor(months/12)+' th':null,months%12+' bl',days+' hr'].filter(Boolean).join(' ');
}
export function ClinicalPatientBanner({queue,encounter,contextReady,summary}:{queue:QueueItem;encounter:EncounterItem|null;contextReady:boolean;summary:ClinicalSummary}){
 const p=summary.patient;
 const current=encounter?.registrationId===queue.registration.id&&encounter.registration.patient.id===p.id?encounter:null;
 const payer:Record<string,string>={SELF_PAY:'Umum',BPJS:'BPJS',INSURANCE:'Asuransi'};
 const status:Record<string,string>={IN_PROGRESS:'Dalam pelayanan',REGISTERED:'Terdaftar',SIGNED:'Ditandatangani',AMENDED:'Addendum',COMPLETED:'Selesai'};
 const notes=p.allergiesNote?.trim();
 const records=summary.allergies.records;
 const initials=p.fullName.trim().split(/\s+/).slice(0,2).map(x=>x[0]?.toUpperCase()).join('');
 return <section aria-label="Identitas dan konteks klinis pasien" className="emr-banner">
  <div className="emr-banner-main">
   <span aria-hidden="true" className="emr-avatar">{initials||'?'}</span>
   <div className="emr-identity"><h3>{p.fullName}</h3><p><strong>No. RM: {p.mrn}</strong> · {p.gender==='MALE'?'Laki-laki':p.gender==='FEMALE'?'Perempuan':'Jenis kelamin belum tersedia'} · {ageAtVisit(p.birthDate,summary.registration.date)}</p></div>
   <div className="emr-visit"><strong>{payer[summary.registration.payerType]||summary.registration.payerType} · {queue.polyclinic.name}</strong><span>Antrean {queue.displayNumber} · {status[current?.status||summary.registration.status]||summary.registration.status}</span></div>
  </div>
  <div className={'emr-allergy '+(notes||records.length?'emr-allergy-alert':'emr-allergy-unknown')} role="status">
   <strong>{notes||records.length?'PERINGATAN ALERGI':'ALERGI BELUM TERKONFIRMASI'}</strong>
   <span>{notes|| (records.length?records.map(a=>a.substanceName).join(' · '):'Lakukan kaji alergi; data kosong bukan berarti tidak ada alergi.')}{records.length>0&&notes?' · '+records.map(a=>a.substanceName).join(' · '):''}{summary.allergies.truncated?' · Daftar belum lengkap':''}</span>
  </div>
  <details className="emr-banner-details"><summary>Detail identitas &amp; keselamatan</summary><div>
   <p>NIK: {p.maskedNik||'Tidak ditampilkan'} · IHS: {p.maskedIhs||'Tidak ditampilkan'}</p>
   <p>Gol. darah: {p.bloodType||'Belum tersedia'} {p.bloodType&&p.rhesus?p.rhesus:''} (status verifikasi belum tersedia)</p>
   <p>Registrasi: {queue.registration.registrationNumber} · RME: {!contextReady?'Belum termuat':current?.encounterNumber||'Belum ada encounter yang dapat diakses'}</p>
   <p>Dokter: {summary.registration.practitioner?.fullName||'Belum ditugaskan'}</p>
   {records.length>0&&<ul>{records.map((a,i)=><li key={i}>{a.substanceName} · {a.clinicalStatus} · {a.verificationStatus} {a.criticality||''}</li>)}</ul>}
   {summary.allergies.latestReview&&<p>Review alergi: {summary.allergies.latestReview.status} · {new Date(summary.allergies.latestReview.reviewedAt).toLocaleDateString('id-ID')}</p>}
   <p>Status kehamilan belum tersedia dari episode terverifikasi.</p>
  </div></details>
 </section>;
}
