'use client';
import React, {useState,useEffect} from 'react';
import type {PediatricContext} from '../lib/cln-api';
import {growthIndicators, verifiedPreviewPack, allowUatPreview, type GrowthIndicator, type Sex, type ReferencePack} from '../lib/who-growth';
import {fmtGrowth as fmt,growthXAxis,growthYAxis,referenceCurves,growthDisplayRows,growthSegments,growthDate,growthAge,lengthAxis,transitionGuide,type GrowthDisplayRow} from '../lib/who-growth-display';
import source from '../lib/who-growth-reference.json';

const input:unknown=source;
const zLabel=(z:number)=>z>0?'+'+z:String(z);
export function PediatricWhoGrowth({data}:{data:PediatricContext}) {
  const [indicator,setIndicator]=useState<GrowthIndicator>('wfa');
  const [verified,setVerified]=useState<ReferencePack|null>(null);
  const [selected,setSelected]=useState<string|null>(null);
  useEffect(()=>{
    let alive=true;
    verifiedPreviewPack(input).then(p=>{if(alive)setVerified(p);});
    return ()=>{alive=false;};
  },[]);
  const enabled=verified!==null && typeof window!=='undefined' &&
    allowUatPreview(process.env.NEXT_PUBLIC_FARISMED_WHO_UAT_PREVIEW,window.location.hostname,data.uatSynthetic);
  const pack=enabled?verified:null;
  const metric=growthIndicators.find(x=>x.id===indicator)!;
  const sex=data.demographics?.gender;
  const eligible=sex==='MALE'||sex==='FEMALE';
  const rows=pack&&eligible?pack.tables[indicator][sex as Sex]:[];
  const results=pack&&eligible?growthDisplayRows(pack,indicator,data):[];
  const points=results.filter(r=>r.result.point&&!r.result.point.flagged);
  const latest=results.filter(r=>r.measuredAt).at(-1);
  const curves=referenceCurves(rows);
  const axis=growthXAxis(indicator);
  const yAxis=growthYAxis(indicator,curves.flatMap(c=>c.points.map(p=>p[1])).concat(points.map(r=>r.result.point!.value)));
  const chartOk=rows.length>0&&yAxis!==null;
  const X=(x:number)=>74+724*(x-axis.min)/(axis.max-axis.min);
  const Y=(y:number)=>326-300*(y-yAxis!.min)/(yAxis!.max-yAxis!.min);
  const segments=growthSegments(indicator,results);
  const curveLabels=chartOk?curves.map(c=>({z:c.z,actual:Y(c.points[c.points.length-1][1]),y:0})).sort((a,b)=>a.actual-b.actual):[];
  curveLabels.forEach((l,i)=>{l.y=Math.max(l.actual,i?curveLabels[i-1].y+15:26);});
  if(curveLabels.length&&curveLabels[curveLabels.length-1].y>326){
    const offset=curveLabels[curveLabels.length-1].y-326;
    curveLabels.forEach(l=>{l.y-=offset;});
  }
  const pointKey=(r:GrowthDisplayRow)=>JSON.stringify([data.currentEncounterId,indicator,r.id,r.v?.id,r.measuredAt,r.result.point]);
  const active=points.find(r=>pointKey(r)===selected);
  const methodRelevant=indicator==='lhfa'||indicator==='bmifa'||lengthAxis(indicator);
  const valueText=(r:GrowthDisplayRow)=>r.raw!==null?fmt(r.raw)+' '+metric.unit:
    r.result.point?fmt(r.result.point.value)+' '+metric.unit:'—';
  const pointText=(r:GrowthDisplayRow)=>[
    growthDate(r.measuredAt!)+' WIB',growthAge(r.age!),fmt(r.result.point!.value)+' '+metric.unit,
    'Z '+fmt(r.result.point!.z),...(methodRelevant?[r.method]:[])
  ].join(' · ');
  const detail=(r:GrowthDisplayRow)=>r.result.point?
    'Z '+fmt(r.result.point.z)+(r.result.point.flagged?' · Perlu verifikasi pengukuran':''):r.result.reason;
  return <section className="fm-ob-card fm-who-panel rounded-xl border border-border bg-card p-4" aria-label="Referensi pertumbuhan WHO">
    <h3>Referensi pertumbuhan WHO</h3>
    <p className="fm-trend-note">Pratinjau UAT sintetis · WHO Child Growth Standards, usia di bawah 5 tahun. Bukan diagnosis atau klasifikasi status gizi. Tidak menyimpan hasil ke RME.</p>
    <label>Indikator WHO<select value={indicator} onChange={e=>{setSelected(null);setIndicator(e.target.value as GrowthIndicator);}}>
      {growthIndicators.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}
    </select></label>
    {!pack?<p role="status">{verified?'Pratinjau WHO hanya tersedia untuk UAT lokal dengan data sintetis dan aktivasi eksplisit.':'Referensi WHO belum diimpor dan divalidasi. Kurva dan Z-score tidak ditampilkan.'}</p>:
      !eligible?<p role="status">Jenis kelamin referensi belum tersedia.</p>:<>
      <p className="fm-trend-note">Sumber: WHO anthro {pack.version} · {sex==='MALE'?'Laki-laki':'Perempuan'} · {metric.unit}</p>
      <div className="fm-who-summary">
        <div><span>Pengukuran terakhir (waktu ukur valid)</span><strong>{latest?growthDate(latest.measuredAt!)+' WIB':'Belum tersedia'}</strong></div>
        <div><span>Umur saat ukur</span><strong>{latest?growthAge(latest.age!):'—'}</strong></div>
        <div><span>Nilai {indicator==='bmifa'?'referensi':'tercatat'}</span><strong>{latest?valueText(latest):'—'}</strong></div>
        <div><span>Z-score</span><strong>{latest?.result.point?fmt(latest.result.point.z)+(latest.result.point.flagged?' · Perlu verifikasi':''):'Tidak tersedia'}</strong></div>
      </div>
      {chartOk&&<>
        <div className="fm-who-legend" aria-label="Legenda kurva">
          <span><i className="median"/> Median (0 SD)</span><span><i className="sd2"/> ±2 SD</span><span><i className="sd3"/> ±3 SD</span><span><i className="point"/> Pengukuran valid</span>
          {segments.length>0&&<span><i className="series"/> Pengukuran berurutan</span>}
        </div>
        <div className="fm-who-chart-scroll" tabIndex={0} aria-label="Area grafik, dapat digulir horizontal">
        <svg role="group" aria-label={'Kurva referensi '+metric.label} viewBox="0 0 900 380" className="fm-who-chart">
          {yAxis.ticks.map(v=><g key={v}><line x1="74" x2="798" y1={Y(v)} y2={Y(v)} className="fm-who-grid"/><text textAnchor="end" x="65" y={Y(v)+4}>{fmt(v)}</text></g>)}
          {axis.ticks.map(t=><g key={t.x}><line x1={X(t.x)} x2={X(t.x)} y1="26" y2="326" className="fm-who-grid"/><text className="fm-who-x-tick" textAnchor="middle" x={X(t.x)} y="344">{t.label}</text></g>)}
          {transitionGuide(indicator)&&<line x1={X(731)} x2={X(731)} y1="26" y2="326" stroke="#8995a3" strokeDasharray="2 3"/>}
          <text x="74" y="15">{metric.unit}</text>
          {curves.map(c=><g key={c.z}><polyline className="fm-who-reference" fill="none" stroke={c.z===0?'#0b665e':'#64748b'} strokeWidth={c.z===0?2.4:1.5} strokeDasharray={c.z===0?undefined:Math.abs(c.z)===2?'7 4':'2 4'} points={c.points.map(([x,y])=>X(x)+','+Y(y)).join(' ')}/></g>)}
          {curveLabels.map(l=><g key={l.z}><line x1="798" y1={l.actual} x2="805" y2={l.y} stroke="#64748b" opacity=".6"/><text x="809" y={l.y+4}>{zLabel(l.z)} SD</text></g>)}
          {segments.map((s,i)=><path key={i} className="fm-who-patient-line" d={s.map((r,j)=>(j?'L':'M')+X(r.result.point!.x)+' '+Y(r.result.point!.value)).join(' ')} fill="none" stroke="#17456a" strokeWidth="1.8"/>)}
          {points.map(r=><circle key={r.id} className="fm-who-point" cx={X(r.result.point!.x)} cy={Y(r.result.point!.value)} r="5" fill="#17456a" stroke="white" strokeWidth="1.5"
            tabIndex={0} role="button" aria-label={pointText(r)} aria-pressed={active===r}
            onMouseEnter={()=>setSelected(pointKey(r))} onMouseLeave={()=>setSelected(null)}
            onFocus={()=>setSelected(pointKey(r))} onBlur={()=>setSelected(null)}
            onClick={()=>setSelected(pointKey(r))} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setSelected(pointKey(r));}else if(e.key==='Escape')setSelected(null);}}>
            <title>{pointText(r)}</title></circle>)}
          {active&&(()=>{
            const p=active.result.point!;
            const x=Math.max(76,Math.min(X(p.x)+10,798-252));
            const y=Math.max(27,Math.min(Y(p.value)-77,326-70));
            return <g aria-hidden="true" pointerEvents="none" className="fm-who-tooltip">
              <rect x={x} y={y} width="252" height="68" rx="6" fill="#fff" stroke="#64748b"/>
              <text x={x+10} y={y+17} fill="#172b36">{growthDate(active.measuredAt!)} WIB</text>
              <text x={x+10} y={y+34} fill="#172b36">{growthAge(p.age)}</text>
              <text x={x+10} y={y+51} fill="#172b36">{fmt(p.value)} {metric.unit} · Z {fmt(p.z)}</text>
            </g>;
          })()}
          <text x="436" y="369" textAnchor="middle">{lengthAxis(indicator)?'Panjang/tinggi (cm)':'Umur (bulan)'}</text>
        </svg>
        </div>
        <div className="fm-who-point-detail" role="status">{active?pointText(active):points.length?'Arahkan penunjuk atau fokuskan titik untuk melihat rincian.':'Tidak ada titik yang memenuhi syarat untuk indikator ini.'}</div>
      </>}
      {transitionGuide(indicator)&&<p className="fm-trend-note">Garis vertikal menandai peralihan referensi pada hari ke-731; kurva mengikuti koordinat sumber tanpa penghalusan.</p>}
      {!lengthAxis(indicator)&&results.some(r=>!r.measuredAt)&&<p className="fm-trend-note">Garis antarpengukuran tidak ditampilkan karena terdapat waktu ukur yang tidak terverifikasi.</p>}
      <p className="fm-trend-note">Nilai ekstrem tidak diplot. Umur kronologis; usia koreksi prematur dan status edema belum tersedia secara terstruktur. Tanda — berarti tidak tersedia.</p>
      <h4>Riwayat pengukuran</h4>
      {data.truncated&&<p className="fm-trend-note">Riwayat dibatasi oleh data yang tersedia.</p>}
      {results.length===0?<p>Belum ada pengukuran.</p>:<div className="fm-who-table-scroll"><table className="fm-who-results">
        <thead><tr><th scope="col">Waktu ukur / kunjungan</th><th scope="col">Umur saat ukur</th><th scope="col">Nilai / metode</th><th scope="col">Z-score / keterangan</th></tr></thead>
        <tbody>{results.map(r=><tr key={r.id}>
          <td>{r.measuredAt?growthDate(r.measuredAt)+' WIB':'Waktu ukur belum terverifikasi'}<small>Kunjungan {r.visit.registration.registrationDate.slice(0,10)}</small></td>
          <td>{r.age===null?'—':growthAge(r.age)}</td>
          <td>{valueText(r)}{r.result.point&&r.raw!==null&&Math.abs(r.raw-r.result.point.value)>0.00001&&<small>Nilai referensi: {fmt(r.result.point.value)} {metric.unit}</small>}{methodRelevant&&r.v&&<small>{r.method}{lengthAxis(indicator)&&r.v.heightCm!=null?' · '+fmt(Number(r.v.heightCm))+' cm':''}</small>}</td>
          <td>{detail(r)}{r.result.point&&!r.result.point.flagged&&<button type="button" className="fm-who-detail-button" onFocus={()=>setSelected(pointKey(r))} onBlur={()=>setSelected(null)} onClick={()=>setSelected(pointKey(r))} aria-label={'Rincian titik: '+pointText(r)}>Rincian titik</button>}</td>
        </tr>)}</tbody>
      </table></div>}
    </>}
  </section>;
}
