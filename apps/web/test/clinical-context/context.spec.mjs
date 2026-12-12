import { test, expect, pause } from './fixtures.mjs';
const soap=page=>page.getByLabel('Subjective (Anamnesis)');
const save=page=>page.getByRole('button',{name:/Simpan Draft RME/});
const banner=page=>page.getByRole('region',{name:'Identitas dan konteks klinis pasien'});
async function selectA(page,clinic){
  const visits=await clinic.open();
  await visits.selectOption(clinic.a.registration.id);
  await expect(soap(page)).toHaveValue('Synthetic SOAP A');
  return visits;
}
test('CTX-T02 failed save and switch preserves current visit and draft',async({page,clinic})=>{
  const visits=await selectA(page,clinic);
  await soap(page).fill('Synthetic unsaved SOAP');
  clinic.failSave=true;
  await test.step('dirty navigation must offer save/discard/cancel',async()=>{
    await expect(visits).toBeEnabled();
    await visits.selectOption(clinic.b.registration.id);
    const modal=page.getByRole('dialog');
    await expect(modal).toBeVisible();
    await modal.getByRole('button',{name:/Simpan.*(Pindah|Lanjutkan)/i}).click();
  });
  await expect.poll(()=>clinic.requests.length).toBe(1);
  await expect(visits).toHaveValue(clinic.a.registration.id);
  await expect(soap(page)).toHaveValue('Synthetic unsaved SOAP');
  await expect(page).toHaveURL(/\/dashboard$/);
});
test('CTX-T06 delayed A response cannot overwrite patient B',async({page,clinic})=>{
  const visits=await clinic.open();
  clinic.delayA=true;
  await visits.selectOption(clinic.a.registration.id);
  await expect.poll(()=>clinic.reads.filter(r=>r.id===clinic.a.registration.id).length).toBeGreaterThanOrEqual(2);
  await pause(200);
  await visits.selectOption(clinic.b.registration.id);
  await expect(soap(page)).toHaveValue('Synthetic SOAP B');
  await expect.poll(()=>clinic.finished.filter(r=>r.id===clinic.a.registration.id).length,{timeout:5000}).toBeGreaterThanOrEqual(2);
  await expect(visits).toHaveValue(clinic.b.registration.id);
  await expect(soap(page)).toHaveValue('Synthetic SOAP B');
  await expect(banner(page)).toContainText('CTX-B');
  await expect(banner(page)).not.toContainText('CTX-A');
});
test('CTX-T07 wrong encounter response is not shown',async({page,clinic})=>{
  const visits=await clinic.open();
  clinic.mismatch=true;
  await visits.selectOption(clinic.b.registration.id);
  await expect(page.getByRole('alert').filter({hasText:/Konteks encounter tidak cocok/}).first()).toBeVisible();
  await expect(soap(page)).toHaveCount(0);
});
test('CTX-T09 focus revalidation hides clinical DOM after scoped denial',async({page,clinic})=>{
  await selectA(page,clinic);
  clinic.deny=true;
  const reads=clinic.reads.length;
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await test.step('focus revalidates selected clinical context',async()=>{
    await expect.poll(()=>clinic.reads.length,{timeout:5000}).toBeGreaterThan(reads);
  });
  await expect(soap(page)).toHaveCount(0);
  await expect(banner(page)).toHaveCount(0);
  await expect(save(page)).toHaveCount(0);
  expect(clinic.requests).toHaveLength(0);
});
test('CTX-T12/T13 SOAP-only browser payload omits untouched arrays',async({page,clinic})=>{
  await selectA(page,clinic);
  await soap(page).fill('Synthetic SOAP edit only');
  await save(page).click();
  await expect.poll(()=>clinic.requests.length).toBe(1);
  expect(clinic.requests[0]).not.toHaveProperty('diagnoses');
  expect(clinic.requests[0]).not.toHaveProperty('procedures');
});
test('CTX-T14/T17 TTV rapid click and reset after success',async({page,clinic})=>{
  await selectA(page,clinic);
  const pulse=page.getByLabel('Nadi (x/mnt)');
  await pulse.fill('82');
  clinic.saveDelay=250;
  await save(page).evaluate(button=>{button.click();button.click();});
  await expect.poll(()=>clinic.a.encounter.vitalSigns.length).toBe(1);
  await expect(pulse).toHaveValue('');
  expect(clinic.requests).toHaveLength(1);
  await expect(page.getByText(/Riwayat TTV/i)).toBeVisible();
});
test('CTX-T16 failed TTV save preserves input',async({page,clinic})=>{
  await selectA(page,clinic);
  clinic.failSave=true;
  const pulse=page.getByLabel('Nadi (x/mnt)');
  await pulse.fill('83');
  await save(page).click();
  await expect(page.getByRole('alert').filter({hasText:/Synthetic save failed/}).first()).toBeVisible();
  await expect(pulse).toHaveValue('83');
  expect(clinic.a.encounter.vitalSigns).toHaveLength(0);
});
for(const width of [375,768,1440]){
  test('CTX-T18 banner and editor at '+width+'px',async({page,clinic})=>{
    await page.setViewportSize({width,height:900});
    await selectA(page,clinic);
    await expect(banner(page).getByText('Synthetic allergy warning A',{exact:false})).toBeVisible();
    await soap(page).fill('Synthetic responsive edit');
    await expect(soap(page)).toHaveValue('Synthetic responsive edit');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  });
}

test('WP02 transient 503 keeps dirty SOAP and blocks save until recovery',async({page,clinic})=>{
  await selectA(page,clinic);
  await soap(page).fill('Synthetic retained during outage');
  clinic.summaryUnavailable=true;
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await expect(page.getByRole('status').filter({hasText:/Koneksi terputus/})).toBeVisible();
  await expect(soap(page)).toHaveValue('Synthetic retained during outage');
  await expect(save(page)).toBeDisabled();
  expect(clinic.requests).toHaveLength(0);
  clinic.summaryUnavailable=false;
  await expect(save(page)).toBeEnabled({timeout:10000});
  await expect(soap(page)).toHaveValue('Synthetic retained during outage');
  await save(page).click();
  await expect.poll(()=>clinic.requests.length).toBe(1);
});
for(const action of ['Simpan & Pindah','Buang Perubahan','Batal']){
  test('CTX navigation '+action,async({page,clinic})=>{
    const visits=await selectA(page,clinic);
    await soap(page).fill('Synthetic navigation draft');
    await visits.selectOption(clinic.b.registration.id);
    await page.getByRole('dialog').getByRole('button',{name:action,exact:true}).click();
    if(action==='Batal'){
      await expect(visits).toHaveValue(clinic.a.registration.id);
      await expect(soap(page)).toHaveValue('Synthetic navigation draft');
      expect(clinic.requests).toHaveLength(0);
    }else{
      await expect(visits).toHaveValue(clinic.b.registration.id);
      await expect(soap(page)).toHaveValue('Synthetic SOAP B');
      expect(clinic.requests).toHaveLength(action==='Simpan & Pindah'?1:0);
    }
  });
}
