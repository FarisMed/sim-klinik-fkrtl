import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('reflect-metadata');
require('ts-node').register({ transpileOnly: true, compilerOptions: {
  module: 'CommonJS', moduleResolution: 'Node', experimentalDecorators: true, emitDecoratorMetadata: true,
} });
const { plainToInstance } = require('class-transformer');
const { validateSync } = require('class-validator');
const { VitalSignInputDto } = require('../src/modules/cln/dto/upsert-encounter.dto.ts');
const errors = fields => validateSync(plainToInstance(VitalSignInputDto, fields), {
  whitelist: true, forbidNonWhitelisted: true,
});

test('existing shared vitals and omitted pediatric measures remain valid', () => {
  assert.equal(errors({ weightKg: 13.5, heightCm: 95 }).length, 0);
  assert.equal(errors({}).length, 0);
});
test('both pediatric measurements and individual measurement are accepted', () => {
  assert.equal(errors({ headCircumferenceCm: 49.15, midUpperArmCircumferenceCm: 15.3 }).length, 0);
  assert.equal(errors({ headCircumferenceCm: 49 }).length, 0);
  assert.equal(errors({ midUpperArmCircumferenceCm: 15 }).length, 0);
});
test('invalid values are rejected, not converted to missing measurements or zero', () => {
  for (const key of ['headCircumferenceCm', 'midUpperArmCircumferenceCm']) {
    for (const value of [null, '', '49', false, 0, -1, 1000, 2.345, Infinity, NaN]) {
      assert.ok(errors({ [key]: value }).some(error => error.property === key));
    }
  }
});

test('measurement metadata is explicit, optional and strictly typed', () => {
  assert.equal(errors({ heightCm: 95, measuredAt: '2026-12-23T08:30:00+07:00', heightMeasurementMethod: 'STANDING_HEIGHT' }).length, 0);
  assert.equal(errors({ measuredAt: '2026-12-23T01:30:00Z', heightMeasurementMethod: 'RECUMBENT_LENGTH' }).length, 0);
  for (const value of [null, '', '2026-12-23', '2026-12-23T08:30:00', '2026-02-30T08:30:00Z'])
    assert.ok(errors({ measuredAt: value }).some(e => e.property === 'measuredAt'));
  for (const value of [null, '', 'UNKNOWN', 'standing', 1])
    assert.ok(errors({ heightMeasurementMethod: value }).some(e => e.property === 'heightMeasurementMethod'));
});
