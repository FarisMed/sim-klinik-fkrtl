// Standalone Chromium check with synthetic data; run only after --write-preview
// (or with the empty reference to validate the fail-closed state).
import {chromium,expect} from '@playwright/test';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const web=path=>fileURLToPath(new URL('../../'+path,import.meta.url));
const artifact=JSON.parse(readFileSync(web('src/lib/who-growth-reference.json'),'utf8'));
const active=Object.keys(artifact).length>0;
if(process.env.FARISMED_WHO_REQUIRE_REFERENCE==='1')assert.ok(active,'Generate verified preview first');
const compile=path=>ts.transpileModule(readFileSync(web(path),'utf8'),{compilerOptions:{
  module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
const browser=await chromium.launch(process.env.FARISMED_CHROMIUM_PATH?{executablePath:process.env.FARISMED_CHROMIUM_PATH}:{});
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<div id="root"></div>'}));
  await page.goto('http://localhost/');
  await page.addStyleTag({path:web('src/app/dashboard/workspace.css')});
  for(const lib of ['react','react-dom'])await page.addScriptTag({path:web('node_modules/'+lib+'/umd/'+lib+'.development.js')});
  await page.evaluate(reference=>{
    window.exports={};
    window.require=name=>name==='react'?window.React:name.endsWith('.json')?reference:window.exports;
    window.process={env:{NEXT_PUBLIC_FARISMED_WHO_UAT_PREVIEW:'1'}};
  },artifact);
  await page.addScriptTag({content:'(()=>{'+compile('src/lib/who-growth.ts')+'})();'});
  await page.addScriptTag({content:'(()=>{'+compile('src/lib/who-growth-display.ts')+'})();'});
  await page.addScriptTag({content:'(()=>{'+compile('src/components/pediatric-who-growth.tsx')+'})();'});
  await page.evaluate(()=>{
    const data={uatSynthetic:true,demographics:{birthDate:'2020-01-01',gender:'MALE'},currentEncounterId:'synthetic',truncated:false,
      visits:[{id:'synthetic',status:'SIGNED',registration:{registrationDate:'2021-05-15'},vitalSigns:[{
        measuredAt:new Date(Date.UTC(2020,0,501)).toISOString(),weightKg:9,heightCm:75,headCircumferenceCm:44,heightMeasurementMethod:'RECUMBENT_LENGTH'}]},
      {id:'extreme',status:'SIGNED',registration:{registrationDate:'2021-05-16'},vitalSigns:[{
        measuredAt:new Date(Date.UTC(2020,0,502)).toISOString(),headCircumferenceCm:100,heightMeasurementMethod:null}]}]};
    const root=ReactDOM.createRoot(document.getElementById('root'));
    window.render=(synthetic,flag,series=false)=>{window.process.env.NEXT_PUBLIC_FARISMED_WHO_UAT_PREVIEW=flag;
      const extra=(id,day,hc)=>({id,status:'SIGNED',registration:{registrationDate:'2021-05-20'},vitalSigns:[{measuredAt:new Date(Date.UTC(2020,0,day)).toISOString(),headCircumferenceCm:hc}]});
      root.render(React.createElement(window.exports.PediatricWhoGrowth,{data:{...data,uatSynthetic:synthetic,visits:series?[data.visits[0],extra('next',502,44.1),extra('extreme',503,100),extra('later',504,44.2)]:data.visits}}));};
    window.render(true,'1');
  });
  const section=page.getByRole('region',{name:'Referensi pertumbuhan WHO'});
  const chart=section.getByRole('group',{name:/Kurva referensi/});
  if(!active){
    await expect(section.getByText(/belum diimpor dan divalidasi/)).toBeVisible();
    await expect(chart).toHaveCount(0);
    console.log('PASS: empty reference remains inactive');
  }else{
    await expect(chart).toBeVisible();
    await expect(section.locator('circle')).toHaveCount(0);
    await expect(section.getByText(/Status edema belum dikonfirmasi/)).toHaveCount(2);
    for(const id of ['wfa','lhfa','wfl','wfh','bmifa','hcfa']){
      await section.getByLabel('Indikator WHO').selectOption(id);
      await expect(chart).toBeVisible();
      await expect(section.locator('polyline')).toHaveCount(5);
    }
    await expect(section.locator('circle')).toHaveCount(1);
    await expect(section.locator('.fm-who-x-tick')).toHaveText(['0','12','24','36','48','60']);
    await section.locator('circle').focus();
    await expect(section.locator('.fm-who-point-detail')).toContainText('Z -2,35');
    await section.locator('circle').press('Escape');
    await expect(section.locator('.fm-who-point-detail')).toContainText('fokuskan titik');
    await expect(section.locator('.fm-who-patient-line')).toHaveCount(0);
    assert.ok((await chart.boundingBox()).height<=420,'Desktop chart must remain compact');
    await expect(section.locator('.fm-who-summary')).toContainText('Pengukuran terakhir');
    await page.evaluate(()=>window.render(true,'1',true));
    await expect(section.locator('circle')).toHaveCount(3);
    await expect(section.locator('.fm-who-patient-line')).toHaveCount(1);
    // The three daily measurements overlap. Hover an exposed part of the
    // original marker and require its own measurement in the tooltip.
    const first = section.locator('circle').first();
    await first.scrollIntoViewIfNeeded();
    const position = await first.evaluate(marker => {
      const box = marker.getBoundingClientRect();
      for (let y = Math.round(box.top); y < box.bottom; y++) {
        for (let x = Math.round(box.left); x < box.right; x++) {
          if (document.elementFromPoint(x, y) === marker) return {x, y};
        }
      }
      return null;
    });
    assert.ok(position, 'First measurement must remain pointer-accessible');
    await page.mouse.move(position.x, position.y);
    await expect(first).toHaveAttribute('aria-pressed', 'true');
    await expect(section.locator('.fm-who-tooltip')).toBeVisible();
    await expect(section.locator('.fm-who-tooltip')).toContainText('44 cm · Z -2,35');
    await page.setViewportSize({width:390,height:844});
    const scroll=section.locator('.fm-who-chart-scroll');
    assert.ok(await scroll.evaluate(e=>e.scrollWidth>e.clientWidth),'Narrow chart scrolls within its container');
    await page.setViewportSize({width:1440,height:900});
    await page.evaluate(()=>window.render(true,'1'));
    await expect(section.locator('.fm-who-results').getByText(/Z -2,35/)).toBeVisible();
    await expect(section.locator('.fm-who-results').getByText(/Perlu verifikasi pengukuran/)).toBeVisible();
    await page.evaluate(()=>window.render(false,'1'));
    await expect(chart).toHaveCount(0);
    await expect(section.getByText(/hanya tersedia untuk UAT lokal/)).toBeVisible();
    await page.evaluate(()=>window.render(true,'0'));
    await expect(chart).toHaveCount(0);
    await page.evaluate(()=>window.render(true,'1'));
    await expect(chart).toBeVisible();
    console.log('PASS: all six curves; missing edema; extreme-point exclusion; synthetic/activation switching');
  }
}finally{await browser.close();}
