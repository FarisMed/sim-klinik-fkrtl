import { test as base, expect } from '@playwright/test';
import { apiBase, apiOrigin, webOrigin } from '../browser/environment.mjs';

const uuid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const doctor = { id: uuid(1), fullName: 'Synthetic CTX Doctor' };
const unit = { id: uuid(2), code: 'CTX', name: 'Synthetic CTX Clinic' };
const date = '2026-12-12T00:00:00.000Z';
function makeVisit(n, label) {
  const patient = { id: uuid(n), mrn: 'CTX-' + label, fullName: 'Synthetic CTX Patient ' + label,
    gender: 'FEMALE', birthDate: '1990-01-01T00:00:00.000Z', bloodType: null, rhesus: null,
    allergiesNote: 'Synthetic allergy warning ' + label, maskedNik: '••••1234', maskedIhs: null };
  const registration = { id: uuid(n+10), registrationNumber: 'REG-CTX-' + label, registrationDate: date,
    payerType: 'SELF_PAY', chiefComplaint: null, patient, polyclinic: unit, status: 'IN_PROGRESS', visitType: 'NEW_VISIT' };
  const encounter = { id: uuid(n+20), encounterNumber: 'ENC-CTX-' + label, registrationId: registration.id,
    status: 'IN_PROGRESS', signedAt: null, updatedAt: '2026-12-12T01:00:00.000Z', practitioner: doctor,
    registration, subjective: 'Synthetic SOAP ' + label, objective: '', assessment: '', plan: '',
    clinicalInstruction: null, followUpPlan: null, obstetricAssessment: null, vitalSigns: [],
    diagnoses: [{ id: uuid(n+30), icd10Code: 'Z00.0', icd10Name: 'Synthetic diagnosis', diagnosisType: 'PRIMARY', clinicalNote: 'preserve diagnosis' }],
    procedures: [{ id: uuid(n+40), icd9cmCode: '89.03', procedureName: 'Synthetic procedure', quantity: 2, unitPrice: 0, clinicalNote: 'preserve procedure' }],
    addendums: [] };
  const summary = { patient, registration: { id: registration.id, number: registration.registrationNumber, date,
    payerType: 'SELF_PAY', status: 'IN_PROGRESS', polyclinic: unit, practitioner: doctor },
    encounter: { id: encounter.id, number: encounter.encounterNumber, status: encounter.status, signedAt: null },
    allergies: { records: [], truncated: false, latestReview: null } };
  return { patient, registration, encounter, summary, queue: { id: uuid(n+50), queueDate: date, queueNumber: n,
    displayNumber: 'CTX-' + label, status: 'IN_SERVICE', polyclinic: unit, registration } };
}
const pause = ms => new Promise(resolve => setTimeout(resolve,ms));
export { expect, pause };
export const test = base.extend({
  clinic: async ({ page, context }, use) => {
    const a=makeVisit(100,'A'), b=makeVisit(200,'B');
    const state={ a,b, deny:false, summaryUnavailable:false, failSave:false, delayA:false, requests:[], reads:[], finished:[], mismatch:false, saveDelay:0 };
    const session={ accessToken:'synthetic-test-token', expiresIn:3600, sessionId:uuid(3),
      user:{...doctor, username:'ctx@example.invalid', roleCode:'DOCTOR', roleName:'DOCTOR', isDummy:true} };
    const blocked=[];
    const headers={ 'access-control-allow-origin':webOrigin, 'access-control-allow-credentials':'true',
      'access-control-allow-headers':'authorization,content-type,if-match,idempotency-key',
      'access-control-allow-methods':'GET,POST,PATCH,OPTIONS', 'cache-control':'no-store' };
    const reply=(route,body,status=200)=>route.fulfill({status,headers,contentType:'application/json',body:JSON.stringify(body)});
    await context.route('**/*',async route=>{
      const url=new URL(route.request().url()), method=route.request().method();
      if(url.origin===webOrigin)return route.continue();
      if(url.origin!==apiOrigin){blocked.push(url.origin);return route.abort();}
      if(method==='OPTIONS')return route.fulfill({status:204,headers});
      if(url.pathname.endsWith('/core/auth/refresh'))return reply(route,session);
      if(url.pathname.endsWith('/core/auth/me'))return reply(route,{...doctor,role:{code:'DOCTOR'},isActive:true});
      if(url.pathname.endsWith('/reg/queues'))return reply(route,[a.queue,b.queue]);
      if(url.pathname.endsWith('/core/units'))return reply(route,[unit]);
      if(url.pathname.endsWith('/master/print-profile'))return reply(route,null);
      const visit=[a,b].find(v=>url.pathname.includes(v.registration.id));
      if(visit && (url.pathname.endsWith('/summary')||url.pathname.includes('/encounters/by-registration/'))){
        const summary=url.pathname.endsWith('/summary');
        state.reads.push({id:visit.registration.id,summary});
        if(state.delayA && visit===a) await pause(2000);
        try{
          if(state.deny)return await reply(route,{message:'Synthetic access revoked'},403);
          if(summary&&state.summaryUnavailable)return await reply(route,{message:'Synthetic unavailable'},503);
          const result=summary?visit.summary:state.mismatch&&visit===b?a.encounter:visit.encounter;
          await reply(route,result);
        }catch(e){
          // A client abort during navigation is expected, but only for delayed A.
          if(!(state.delayA&&visit===a))throw e;
        }finally{state.finished.push({id:visit.registration.id,summary});}
        return;
      }
      if(url.pathname.endsWith('/cln/encounters')&&method==='POST'){
        const payload=route.request().postDataJSON();
        state.requests.push(payload);
        if(state.saveDelay)await pause(state.saveDelay);
        if(state.deny)return reply(route,{message:'Synthetic access revoked'},403);
        if(state.failSave)return reply(route,{message:'Synthetic save failed'},500);
        const v=[a,b].find(v=>v.registration.id===payload.registrationId);
        if(!v)return reply(route,{message:'Wrong visit'},400);
        const {vitalSign,...rest}=payload;
        Object.assign(v.encounter,rest,{updatedAt:new Date().toISOString()});
        if(vitalSign&&Object.keys(vitalSign).length)v.encounter.vitalSigns.unshift({
          id:uuid(900+v.encounter.vitalSigns.length),recordedAt:new Date().toISOString(),...vitalSign
        });
        return reply(route,v.encounter,201);
      }
      if(method==='GET'&&!url.pathname.includes('/cln/'))return reply(route,[]);
      return reply(route,{message:'Unimplemented synthetic endpoint'},404);
    });
    await context.routeWebSocket(/.*/,socket=>{blocked.push('WebSocket');socket.close();});
    state.open=async()=>{
      await page.goto('/dashboard');
      await expect(page.getByText('Sesi tervalidasi: DOCTOR',{exact:true})).toBeVisible();
      await page.getByRole('navigation',{name:'Navigasi Modul Dashboard'}).getByRole('button',{name:/04-CLN Rekam Medis/}).click();
      const select=page.getByRole('combobox',{name:/Pilih Kunjungan/});
      await expect(select.locator('option')).toHaveCount(3);
      return select;
    };
    await use(state);
    expect(blocked,'external traffic must remain blocked').toEqual([]);
  }
});
