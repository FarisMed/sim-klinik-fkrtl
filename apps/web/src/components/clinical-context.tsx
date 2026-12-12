'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { fetchClinicalSummary, type ClinicalSummary, type EncounterItem } from '../lib/cln-api';
export type SummaryState = { status: 'idle' | 'loading' | 'error' | 'ready'; data?: ClinicalSummary; error?: string };
export function useClinicalSummary(token: string, patientId: string, registrationId: string, revision: string): SummaryState {
  const [state, setState] = useState<{token: string; patientId: string; registrationId: string; revision: string; result: SummaryState} | null>(null);
  useEffect(() => {
    if (!patientId || !registrationId) return;
    const controller = new AbortController();
    const update = (result: SummaryState) => { if (!controller.signal.aborted) setState({token,patientId,registrationId,revision,result}); };
    setState(previous=>previous?.patientId===patientId&&previous.registrationId===registrationId&&previous.revision===revision&&previous.result.status==='ready'?{...previous,token}: {token,patientId,registrationId,revision,result:{status:'loading'}});
    void fetchClinicalSummary(token,patientId,registrationId,controller.signal).then(data=>update({status:'ready',data})).catch(e=>update({status:'error',error:e instanceof Error?e.message:'Ringkasan tidak tersedia.'}));
    return () => controller.abort();
  }, [token,patientId,registrationId,revision]);
  if (!patientId || !registrationId) return {status:'idle'};
  return state?.patientId===patientId && state.registrationId===registrationId && state.revision===revision ? state.result : {status:'loading'};
}
const PatientContext = createContext<ClinicalSummary['patient'] | null>(null);
const EncounterContext = createContext<{registration: ClinicalSummary['registration']; encounter: EncounterItem | null} | null>(null);
export function PatientContextProvider({summary,children}:{summary:ClinicalSummary;children:ReactNode}) {
  return <PatientContext.Provider value={summary.patient}>{children}</PatientContext.Provider>;
}
export function EncounterContextProvider({summary,encounter,children}:{summary:ClinicalSummary;encounter:EncounterItem|null;children:ReactNode}) {
  const current = encounter?.registrationId===summary.registration.id && encounter.registration.patient.id===summary.patient.id ? encounter : null;
  return <EncounterContext.Provider value={{registration:summary.registration,encounter:current}}>{children}</EncounterContext.Provider>;
}
export const usePatientContext=()=>useContext(PatientContext);
export const useEncounterContext=()=>useContext(EncounterContext);
