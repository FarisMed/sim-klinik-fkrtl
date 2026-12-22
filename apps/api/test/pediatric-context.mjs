import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PEDIATRIC_SPECIALTY_CODES, pediatricVisitScope, pediatricHistoryScope } from '../src/modules/cln/pediatric-context.ts';
test('explicit specialty master codes are distinct from general and obstetrics', () => {
  assert.ok(PEDIATRIC_SPECIALTY_CODES.includes('PEDIATRICS'));
  assert.ok(PEDIATRIC_SPECIALTY_CODES.includes('SP-A'));
  assert.ok(!PEDIATRIC_SPECIALTY_CODES.includes('GENERAL'));
  assert.ok(!PEDIATRIC_SPECIALTY_CODES.includes('OBGYN'));
  assert.equal(new Set(PEDIATRIC_SPECIALTY_CODES).size,PEDIATRIC_SPECIALTY_CODES.length);
});
test('selected visit scope binds patient, unit and practitioner', () => {
  assert.deepEqual(pediatricVisitScope('patient','unit','doctor'), {
    practitionerId:'doctor',registration:{patientId:'patient',polyclinicId:'unit',status:{not:'CANCELLED'}}
  });
});
test('history excludes selected encounter, other practitioner/unit/patient and unsigned visits', () => {
  assert.deepEqual(pediatricHistoryScope('patient','unit','doctor','current'), {
    ...pediatricVisitScope('patient','unit','doctor'),id:{not:'current'},status:{in:['SIGNED','AMENDED']},signedAt:{not:null}
  });
});
