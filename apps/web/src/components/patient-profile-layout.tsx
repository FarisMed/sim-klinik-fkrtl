'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { diagnosisTypeLabel, registrationStatusLabel, recordedMeasurement } from '../lib/pediatric-trends';
import type { ClinicalSummary, EncounterItem } from '../lib/cln-api';
import { PatientContextProvider, EncounterContextProvider, usePatientContext, useEncounterContext } from './clinical-context';
export type ProfileTab = 'overview'|'encounter'|'documents'|'family';
const tabs:{id:ProfileTab;label:string}[]=[{id:'overview',label:'Overview'},{id:'encounter',label:'Kunjungan Aktif'},{id:'documents',label:'Penunjang & Dokumen'},{id:'family',label:'Keluarga & Neonatus'}];
const date=(value:string|null|undefined)=>value?new Date(value).toLocaleDateString('id-ID'):'Belum tersedia';
function Overview(){
 const patient=usePatientContext(),context=useEncounterContext();
 if(!patient||!context)return null;
 const {encounter,registration}=context;
 const vitals=encounter?.vitalSigns??[];
 const last=vitals[0];
 const metrics=[['Tekanan darah',last?.systolicBp!=null&&last.diastolicBp!=null?last.systolicBp+'/'+last.diastolicBp+' mmHg':'—'],['Nadi',last?.heartRate!=null?last.heartRate+' x/mnt':'—'],['Suhu',recordedMeasurement(last?.temperatureC,'°C')],['SpO2',last?.spo2!=null?last.spo2+' %':'—'],['Berat badan',recordedMeasurement(last?.weightKg,'kg')],['Tinggi badan',recordedMeasurement(last?.heightCm,'cm')]];
 return <section aria-label="Ringkasan pasien" className="emr-overview">
  <div className="emr-card emr-wide"><div className="emr-card-heading"><h3>Tanda vital terakhir</h3><span>{last?date(last.recordedAt):'Belum tercatat pada kunjungan ini'}</span></div><div className="emr-metrics">{metrics.map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div></div>
  <div className="emr-card"><h3>Demografi pasien</h3><dl><dt>Nama lengkap</dt><dd>{patient.fullName}</dd><dt>Nomor RM</dt><dd>{patient.mrn}</dd><dt>Tanggal lahir</dt><dd>{date(patient.birthDate)}</dd><dt>Golongan darah</dt><dd>{patient.bloodType||'Belum tersedia'}</dd></dl></div>
  <div className="emr-card"><h3>Diagnosis kunjungan aktif</h3>{encounter?.diagnoses.length?<ul>{encounter.diagnoses.map(d=><li key={d.id}><strong>{d.icd10Code}</strong> · {d.icd10Name}<small>{diagnosisTypeLabel(d.diagnosisType)}</small></li>)}</ul>:<p>Belum ada diagnosis tercatat pada kunjungan ini.</p>}</div>
  <div className="emr-card"><h3>Ringkasan kunjungan</h3><dl><dt>Tanggal</dt><dd>{date(registration.date)}</dd><dt>Poli</dt><dd>{registration.polyclinic.name}</dd><dt>Dokter</dt><dd>{registration.practitioner?.fullName||'Belum ditugaskan'}</dd><dt>Status kunjungan</dt><dd>{registrationStatusLabel(registration.status)}</dd><dt>Status RME</dt><dd>{encounter ? ({IN_PROGRESS:'Dalam pelayanan',SIGNED:'Ditandatangani',AMENDED:'Diamendemen'}[encounter.status] ?? encounter.status) : 'Belum tersedia'}</dd></dl></div>
  <div className="emr-card"><h3>Timeline TTV kunjungan ini</h3>{vitals.length?<ol>{vitals.map(v=><li key={v.id}>{date(v.recordedAt)} · Nadi {v.heartRate??'—'} · TD {v.systolicBp??'—'}/{v.diastolicBp??'—'}</li>)}</ol>:<p>Belum ada pengukuran.</p>}</div>
  <div className="emr-card emr-wide"><h3>Informasi longitudinal</h3><p>Riwayat lintas kunjungan, obat rutin, daftar masalah dan consent belum dimuat pada ringkasan ini. Tidak adanya data di sini bukan berarti tidak ada riwayat.</p></div>
 </section>;
}
export function PatientProfileLayout({summary,encounter,tab,onTab,locked,children,banner,documents}:{summary:ClinicalSummary;encounter:EncounterItem|null;tab:ProfileTab;onTab:(tab:ProfileTab)=>void;locked:boolean;children:ReactNode;banner:ReactNode;documents?:ReactNode}){
 const header = useRef<HTMLDivElement>(null);
 useEffect(() => {
   const element = header.current;
   const panel = element?.closest<HTMLElement>('.emr-profile-panel');
   if (!element || !panel) return;
   const measure = () => {
     const height = element.offsetHeight;
     const sticky = window.innerHeight > 550 && !element.querySelector('.fm-patient-details[open]');
     element.dataset.sticky = String(sticky);
     panel.style.setProperty('--patient-height', sticky ? height + 'px' : '0px');
   };
   const observer = new ResizeObserver(measure);
   observer.observe(element);
   element.addEventListener('toggle', measure, true);
   window.addEventListener('resize', measure);
   measure();
   return () => {
     observer.disconnect();
     element.removeEventListener('toggle', measure, true);
     window.removeEventListener('resize', measure);
     panel.style.removeProperty('--patient-height');
   };
 }, []);
 return <PatientContextProvider summary={summary}><EncounterContextProvider summary={summary} encounter={encounter}>
 <div ref={header} className="emr-profile-header">{banner}</div><nav aria-label="Bagian profil pasien" className="emr-tabs">{tabs.map(t=><button key={t.id} type="button" aria-current={tab===t.id?'page':undefined} disabled={locked&&tab!==t.id} onClick={()=>onTab(t.id)}>{t.label}</button>)}</nav>
 {tab==='overview'&&<Overview/>}
 {tab==='documents'&&<section className="emr-card"><h3>Penunjang &amp; Dokumen</h3>{documents ?? <p>Belum ada dokumen dalam konteks ini.</p>}</section>}
 {tab==='family'&&<section className="emr-card"><h3>Keluarga &amp; Neonatus</h3><p>Relasi pasien dan neonatus belum terhubung ke workspace ini.</p></section>}
 <div hidden={tab!=='encounter'} className="emr-encounter-body">{children}</div>
 </EncounterContextProvider></PatientContextProvider>;
}
