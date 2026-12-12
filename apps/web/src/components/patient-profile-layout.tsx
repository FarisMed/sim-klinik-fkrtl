'use client';
import type { ReactNode } from 'react';
import type { ClinicalSummary, EncounterItem } from '../lib/cln-api';
import { PatientContextProvider, EncounterContextProvider, usePatientContext, useEncounterContext } from './clinical-context';
export type ProfileTab = 'overview'|'encounter'|'documents'|'family';
const tabs: {id:ProfileTab;label:string}[]=[{id:'overview',label:'Overview'},{id:'encounter',label:'Active Encounter'},{id:'documents',label:'Penunjang & Dokumen'},{id:'family',label:'Keluarga & Neonatus'}];
function Overview(){
 const patient=usePatientContext(), context=useEncounterContext();
 if(!patient||!context)return null;
 return <section aria-label="Ringkasan pasien" className="rounded border border-slate-300 p-4">
   <h3 className="font-semibold">Ringkasan demografi</h3>
   <p>Nama: {patient.fullName} · RM: {patient.mrn}</p>
   <p>Tanggal lahir: {patient.birthDate?.slice(0,10) || 'Belum tersedia'}</p>
   <p>Penjamin kunjungan: {context.registration.payerType} · Poli: {context.registration.polyclinic.name}</p>
   <p className="mt-2 text-sm text-slate-600">Riwayat longitudinal, masalah aktif, obat rutin dan consent akan dilengkapi pada EMR-03.3.</p>
 </section>;
}
export function PatientProfileLayout({summary,encounter,tab,onTab,locked,children,banner}:{summary:ClinicalSummary;encounter:EncounterItem|null;tab:ProfileTab;onTab:(tab:ProfileTab)=>void;locked:boolean;children:ReactNode;banner:ReactNode}){
 return <PatientContextProvider summary={summary}><EncounterContextProvider summary={summary} encounter={encounter}>
   <div className="emr-profile-header">{banner}
     <nav aria-label="Bagian profil pasien" className="mb-3 flex flex-wrap gap-2">
       {tabs.map(t=><button key={t.id} type="button" aria-current={tab===t.id?'page':undefined}
         disabled={locked&&tab!==t.id} onClick={()=>onTab(t.id)}
         className={'min-h-11 rounded border px-3 py-2 text-sm '+(tab===t.id?'border-teal-800 bg-teal-800 text-white':'border-slate-300 bg-white text-slate-900')}>{t.label}</button>)}
     </nav>
   </div>
   {tab==='overview'&&<Overview/>}
   {tab==='documents'&&<p role="status">Penunjang dan dokumen belum diimplementasikan (EMR-03.5).</p>}
   {tab==='family'&&<p role="status">Relasi keluarga dan neonatus belum diimplementasikan (EMR-03.6).</p>}
   <div hidden={tab!=='encounter'}>{children}</div>
 </EncounterContextProvider></PatientContextProvider>;
}
