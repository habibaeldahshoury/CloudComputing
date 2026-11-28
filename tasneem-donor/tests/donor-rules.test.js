'use strict';

const assert = require('node:assert/strict');
const { setupTestEnv } = require('../../common/tests/helpers/env');
const { check } = require('../../common/tests/helpers/harness');

setupTestEnv('rules-donor');

const eligibility = require('../service/services/eligibility');

check('SR09', 'eligibility accepts an adult donor with sufficient weight', () => {
  const result = eligibility.evaluate({ birthYear: 1990, weightKg: 70 }, '2026-11-24');
  assert.equal(result.eligible, true);
  assert.equal(result.age, 36);
  assert.equal(result.weightKg, 70);
  assert.equal(result.intervalDays, 56);
});

check('SR10', 'eligibility enforces age and weight boundaries', () => {
  assert.match(eligibility.evaluate({ birthYear: 2010, weightKg: 70 }, '2026-11-24').reason, /between 18 and 65/);
  assert.match(eligibility.evaluate({ birthYear: 1950, weightKg: 70 }, '2026-11-24').reason, /between 18 and 65/);
  assert.match(eligibility.evaluate({ birthYear: 1990, weightKg: 49 }, '2026-11-24').reason, /at least 50 kg/);
  assert.equal(eligibility.evaluate({ birthYear: 2010, weightKg: 60 }, '2026-11-24').nextEligibleDate, null);
});

check('SR11', 'eligibility enforces the 56-day interval and deferral', () => {
  const asOf = '2026-11-24';
  const last = eligibility.addDays(asOf, -40);
  const short = eligibility.evaluate({ birthYear: 1990, weightKg: 65, lastDonationDate: last }, asOf);
  assert.equal(short.eligible, false);
  assert.match(short.reason, /At least 56 days/);
  assert.equal(short.nextEligibleDate, eligibility.addDays(last, 56));

  const ok = eligibility.evaluate({ birthYear: 1990, weightKg: 65, lastDonationDate: eligibility.addDays(asOf, -56) }, asOf);
  assert.equal(ok.eligible, true);

  const deferredUntil = eligibility.addDays(asOf, 10);
  const deferred = eligibility.evaluate({ birthYear: 1990, weightKg: 65, deferredUntil }, asOf);
  assert.equal(deferred.eligible, false);
  assert.match(deferred.reason, /deferred until/);
  assert.equal(deferred.nextEligibleDate, deferredUntil);
});

check('SR12', 'eligibility rejects invalid dates and missing profiles', () => {
  assert.throws(() => eligibility.evaluate({ birthYear: 1990, weightKg: 70 }, '24-11-2026'), /date must be a valid date/);
  const missing = eligibility.evaluate(null, '2026-11-24');
  assert.equal(missing.eligible, false);
  assert.match(missing.reason, /profile not found/);
});

check('SR13', 'profile validation covers full and partial updates', () => {
  const full = eligibility.validateProfile({ bloodType: 'O+', weightKg: '62', birthYear: 1990, phone: ' 555 ' });
  assert.deepEqual(full, { bloodType: 'O+', weightKg: 62, birthYear: 1990, phone: '555' });
  assert.deepEqual(eligibility.validateProfile({ weightKg: 70 }, true), { weightKg: 70 });
  assert.throws(() => eligibility.validateProfile({ bloodType: 'Z+', weightKg: 70, birthYear: 1990 }), /bloodType must be one of/);
  assert.throws(() => eligibility.validateProfile({ bloodType: 'O+', weightKg: 20, birthYear: 1990 }), /weightKg must be between/);
  assert.throws(() => eligibility.validateProfile({ bloodType: 'O+', weightKg: 70, birthYear: 1800 }), /birthYear must be a valid year/);
});
