import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pediatricDisplay, recordedPediatricNumber, observationTime, currentPediatricVisit, pediatricSeries, pediatricScaleMax, recordedMeasurement, registrationStatusLabel, diagnosisTypeLabel } from '../src/lib/pediatric-trends.ts';
const early = '2026-11-01T01:00:00Z', late = '2026-12-01T01:00:00Z';
const visit = (id, time, vitalSigns, status = 'SIGNED') => ({ id, status, registration: { registrationDate: time }, vitalSigns, e02ClnPediatricAssessmentEncounterId: null });
const vital = (id, value, measuredAt, recordedAt = late) => ({ id, measuredAt, recordedAt, weightKg: value, heightCm: null, headCircumferenceCm: null, midUpperArmCircumferenceCm: 0, weightMeasurementMethod: 'Tercatat', heightMeasurementMethod: null });
test('preserve zero, reject missing and invalid readings', () => {
  for (const value of [null, undefined, '', '  ', 'NaN', -1, Infinity, true, '0x10']) assert.equal(recordedPediatricNumber(value), null);
  assert.equal(recordedPediatricNumber('0'), 0);
  assert.equal(recordedPediatricNumber('12.50'), 12.5);
  assert.equal(pediatricDisplay(0), '0');
  assert.equal(pediatricDisplay(' '), '—');
});
test('prefer recorded measurement timestamp; never invent a measurement date', () => {
  assert.deepEqual(observationTime(vital('v',4,early)), { at:early,source:'Waktu ukur' });
  assert.deepEqual(observationTime(vital('v',4,null)), { at:late,source:'Waktu pencatatan' });
  assert.deepEqual(observationTime(vital('v',4,'invalid','invalid')), {at:null,source:'Waktu tidak tercatat'});
  assert.equal(observationTime().at,null);
});
test('current dashboard uses selected encounter, not newest history', () => {
  const data = {currentEncounterId:'current',visits:[visit('history',late,[vital('h',9,late)]),visit('current',early,[],'IN_PROGRESS')]};
  assert.equal(currentPediatricVisit(data).id,'current');
  assert.equal(currentPediatricVisit(data).vitalSigns.length,0);
  assert.equal(currentPediatricVisit({...data,currentEncounterId:'other'}),undefined);
});
test('series uses one latest observation per visit without borrowing previous fields', () => {
  const data = {currentEncounterId:'current',visits:[
    visit('current',late,[vital('latest',null,late),vital('older',99,early)],'IN_PROGRESS'),
    visit('old',early,[vital('old','4.50',early)]),
    visit('missing',early,[])
  ]};
  const series = pediatricSeries(data,'weightKg');
  assert.equal(series.length,3);
  assert.equal(series.find(p=>p.id==='old').raw,'4.50');
  assert.equal(series.find(p=>p.id==='current').value,null);
  assert.equal(series.find(p=>p.id==='missing').at,null);
  assert.equal(pediatricScaleMax(series),4.5);
  assert.equal(pediatricSeries(data,'midUpperArmCircumferenceCm').find(p=>p.id==='old').value,0);
});
test('undated values are retained but excluded from the scale', () => {
  const data={currentEncounterId:'current',visits:[visit('current',late,[vital('bad-time',90,null,'invalid')]),visit('old',early,[vital('dated',6,early)])]};
  const series=pediatricSeries(data,'weightKg');
  assert.equal(series.find(p=>p.id==='current').value,90);
  assert.equal(series.find(p=>p.id==='current').at,null);
  assert.equal(pediatricScaleMax(series),6);
  assert.equal(pediatricScaleMax([]),0);
});

test('localized read-only measurements preserve precision and zero without inventing values', () => {
  assert.equal(recordedMeasurement('12.50', 'kg'), '12,50 kg');
  assert.equal(recordedMeasurement(0, 'cm'), '0 cm');
  assert.equal(recordedMeasurement(95, 'cm'), '95 cm');
  for (const value of [null, undefined, '', '  ', 'NaN', Infinity]) assert.equal(recordedMeasurement(value, 'cm'), '—');
});
test('registration and diagnosis labels retain their independent meanings', () => {
  assert.equal(registrationStatusLabel('IN_PROGRESS'), 'Dalam pelayanan');
  assert.equal(registrationStatusLabel('COMPLETED'), 'Selesai');
  assert.equal(diagnosisTypeLabel('PRIMARY'), 'Utama');
  assert.equal(diagnosisTypeLabel('SECONDARY'), 'Sekunder');
  assert.equal(diagnosisTypeLabel('COMPLICATION'), 'Komplikasi');
});
