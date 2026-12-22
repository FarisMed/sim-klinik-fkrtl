// Run from repository root: node --experimental-strip-types --test apps/web/test/pregnancy-trends.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { maternalSeries, fetalSeries, recordedNumber, fetalScaleMax, trendScaleMax, orderedFetuses, orderByFetusNumber, displayRecorded, reportStatusLabel } from '../src/lib/pregnancy-trends.ts';

const early = '2026-11-01T01:00:00Z', late = '2026-12-01T01:00:00Z';
const fetus = id => ({ id, fetusNumber: id === 'a' ? 1 : 2 });
const measurement = (id, fetusId, value, at = late) => ({
  id, fetusId, measuredAt: at, bpdMm: value, efwGrams: value,
  efwFormula: 'Manual', efwFormulaVersion: 'v1', gestationalAgeDays: 140,
});
const report = (status, measurements, options = {}) => ({
  diagnosticReport: { status, verifiedAt: late, superseded: false, ...options },
  measurements,
});
const visit = (id, time, vitalSigns, fundalHeightCm, assessments = []) => ({
  id, status: 'SIGNED', registration: { registrationDate: time }, vitalSigns,
  obstetricAssessment: { fundalHeightCm }, e02ClnFetalAssessmentEncounterId: assessments,
});
const base = () => ({ fetuses: [fetus('a'), fetus('b')], visits: [], reports: [] });

test('numeric values are not coerced from missing or invalid observations', () => {
  for (const value of [null, undefined, '', ' ', 'NaN', 'Infinity', -1, NaN, true, '0x10', '1e3']) assert.equal(recordedNumber(value), null);
  assert.equal(recordedNumber('40.1250'), 40.125);
  assert.equal(recordedNumber(0), 0);
});

test('maternal series chronologically uses the latest persisted vital and original date provenance', () => {
  const data = { ...base(), visits: [
    visit('two', late, [{ id: 'v2', recordedAt: late, measuredAt: null, systolicBp: null }], '25'),
    visit('one', early, [{ id: 'v1', recordedAt: late, measuredAt: early, systolicBp: 120 },
      { id: 'older', recordedAt: early, systolicBp: 110 }], '20'),
  ] };
  const result = maternalSeries(data, 'systolicBp');
  assert.deepEqual(result.map(p => [p.id, p.value, p.at]), [['v1', 120, early], ['v2', null, late]]);
  assert.match(result[0].source, /waktu ukur/);
  assert.match(result[1].source, /pencatatan/);
  assert.deepEqual(maternalSeries(data, 'fundalHeightCm').map(p => [p.value, p.dateOnly]), [['20', true], ['25', true]]);
});

test('visits without observations expose missing rather than zero', () => {
  const data = { ...base(), visits: [visit('one', early, [], null)] };
  assert.equal(maternalSeries(data, 'weightKg')[0].value, null);
  assert.equal(maternalSeries(data, 'fundalHeightCm')[0].value, null);
});

test('twin series does not mix fetus IDs or include fetus from another episode', () => {
  const data = { ...base(), reports: [report('FINAL', [
    measurement('ma', 'a', '40'), measurement('mb', 'b', '41'), measurement('foreign', 'elsewhere', '99'),
  ])] };
  assert.deepEqual(fetalSeries(data, 'a', 'bpdMm').map(p => p.value), ['40']);
  assert.deepEqual(fetalSeries(data, 'b', 'bpdMm').map(p => p.value), ['41']);
  assert.deepEqual(fetalSeries(data, 'elsewhere', 'bpdMm'), []);
});

test('only verified effective report revisions contribute, including when history is truncated', () => {
  const data = { ...base(), truncated: true, reports: [
    report('DRAFT', [measurement('draft', 'a', 1)]),
    report('FINAL', [measurement('old', 'a', 2)], { superseded: true }),
    report('CORRECTED', [measurement('replacement', 'a', '42')]),
    report('FINAL', [measurement('unverified', 'a', 3)], { verifiedAt: null }),
    report('FINAL', [measurement('legacy', 'a', 4)], { superseded: undefined }),
    report('FINAL', [measurement('separate', 'a', 30, early)]),
  ] };
  assert.deepEqual(fetalSeries(data, 'a', 'bpdMm').map(p => p.id), ['separate', 'replacement']);
});

test('pending correction leaves the original approved report in the series', () => {
  const data = { ...base(), reports: [
    report('FINAL', [measurement('original', 'a', 40)]),
    report('DRAFT', [measurement('pending', 'a', 50)]),
  ] };
  assert.deepEqual(fetalSeries(data, 'a', 'bpdMm').map(p => p.id), ['original']);
});

test('EFW preserves manually recorded value, formula and measurement age without calculating', () => {
  const data = { ...base(), reports: [report('FINAL', [
    measurement('missing', 'a', null, early), measurement('manual', 'a', '390.50'),
  ])] };
  const result = fetalSeries(data, 'a', 'efwGrams');
  assert.equal(result[0].value, null);
  assert.equal(result[1].value, '390.50');
  assert.equal(result[1].formula, 'Manual · v1');
  assert.equal(result[1].gestationalAgeDays, 140);
});

test('assessment and ultrasound heart rate remain separate; absent timestamps are not fabricated', () => {
  const data = { ...base(), visits: [visit('one', early, [], null, [
    { id: 'heart', fetusId: 'a', assessedAt: null, heartRateBpm: 140 },
    { id: 'other', fetusId: 'b', assessedAt: early, heartRateBpm: 141 },
  ])], reports: [report('FINAL', [{ ...measurement('scan', 'a', 40), heartRateBpm: 145 }])] };
  assert.deepEqual(fetalSeries(data, 'a', 'heartRateBpm').map(p => [p.value, p.at]), [[140, null]]);
  assert.deepEqual(fetalSeries(data, 'a', 'ultrasoundHeartRateBpm').map(p => p.value), [145]);
});

test('shared fetal scale uses only dated, effective observations of the same metric and episode', () => {
  const data = { ...base(), reports: [
    report('FINAL', [measurement('a1', 'a', 40), measurement('b1', 'b', 41),
      measurement('foreign', 'other', 900), measurement('undated', 'a', 500, null),
      measurement('missing', 'b', ''), measurement('bad', 'a', -5)]),
    report('CORRECTED', [measurement('old', 'a', 999)], { superseded: true }),
    report('DRAFT', [measurement('draft', 'a', 800)]),
    report('FINAL', [measurement('unverified', 'b', 700)], { verifiedAt: null }),
  ] };
  assert.equal(fetalScaleMax(data, 'bpdMm'), 41);
  assert.equal(trendScaleMax(fetalSeries(data, 'a', 'bpdMm')), 40);
  assert.equal(fetalScaleMax(base(), 'bpdMm'), 0);
  assert.equal(fetalScaleMax(data, 'ultrasoundHeartRateBpm'), 0);
});

test('identity ordering is deterministic, non-mutating and keeps unknown historical IDs', () => {
  const fetuses = [fetus('b'), fetus('a')];
  const observations = [measurement('b1','b',41), measurement('unknown','other',99),
    measurement('a1','a',40), measurement('a2','a',42)];
  assert.deepEqual(orderedFetuses(fetuses).map(f => f.id), ['a','b']);
  assert.deepEqual(orderByFetusNumber(observations,fetuses).map(m => m.id), ['a1','a2','b1','unknown']);
  assert.deepEqual(fetuses.map(f => f.id), ['b','a']);
  assert.deepEqual(observations.map(m => m.id), ['b1','unknown','a1','a2']);
});

test('missing display retains zero and distinguishes current from superseded reports', () => {
  for (const value of [null, undefined, '', '   ']) assert.equal(displayRecorded(value), '—');
  assert.equal(displayRecorded(0), 0);
  assert.equal(displayRecorded('0'), '0');
  assert.equal(displayRecorded('Recorded text'), 'Recorded text');
  assert.equal(reportStatusLabel({ status: 'FINAL', superseded: true }), 'Final · Digantikan');
  assert.equal(reportStatusLabel({ status: 'CORRECTED', superseded: true }), 'Koreksi final · Digantikan');
  assert.equal(reportStatusLabel({ status: 'CORRECTED', superseded: false }), 'Koreksi final');
  assert.equal(reportStatusLabel({ status: 'FINAL' }), 'Final');
});
