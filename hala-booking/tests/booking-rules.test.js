'use strict';

const assert = require('node:assert/strict');
const { setupTestEnv, futureDate } = require('../../common/tests/helpers/env');
const { check } = require('../../common/tests/helpers/harness');

setupTestEnv('rules-booking');

const bookingRules = require('../service/services/bookingRules');

check('SR14', 'booking key and status constants are stable', () => {
  assert.equal(bookingRules.bookingKey('drv1', 'donor@example.org'), 'drv1__donor@example.org');
  assert.deepEqual(bookingRules.STATUSES, ['confirmed', 'cancelled', 'attended', 'no_show']);
  assert.equal(bookingRules.ACTIVE, 'confirmed');
});

check('SR15', 'bookable guard checks status, date and eligibility', () => {
  const date = '2026-11-24';
  assert.doesNotThrow(() => bookingRules.assertBookable({ status: 'scheduled', date: '2026-12-01' }, { eligible: true }, date));
  assert.throws(() => bookingRules.assertBookable({ status: 'cancelled', date: '2026-12-01' }, { eligible: true }, date), /not accepting bookings/);
  assert.throws(() => bookingRules.assertBookable({ status: 'scheduled', date: '2026-11-01' }, { eligible: true }, date), /date has passed/);
  assert.throws(() => bookingRules.assertBookable({ status: 'scheduled', date: '2026-12-01' }, { eligible: false, reason: 'Too young' }, date), /Too young/);
  assert.throws(() => bookingRules.assertBookable({ status: 'scheduled', date: 'not-a-date' }, { eligible: true }, date), /Drive date is invalid/);
});

check('SR16', 'cancel ownership and status guards', () => {
  const booking = { id: 'b1', donorId: 'donor1', organizerId: 'org1', status: 'confirmed' };
  assert.doesNotThrow(() => bookingRules.assertCanCancel(booking, { id: 'donor1', role: 'donor' }));
  assert.doesNotThrow(() => bookingRules.assertCanCancel(booking, { id: 'org1', role: 'organizer' }));
  assert.throws(() => bookingRules.assertCanCancel(booking, { id: 'donor2', role: 'donor' }), /belongs to another account/);
  assert.throws(() => bookingRules.assertCanCancel({ ...booking, status: 'cancelled' }, { id: 'donor1' }), /already cancelled/);
  assert.throws(() => bookingRules.assertCanCancel(null, { id: 'donor1' }), /Booking not found/);
});

check('SR17', 'check-in ownership and status guards', () => {
  const booking = { id: 'b1', donorId: 'donor1', organizerId: 'org1', status: 'confirmed' };
  assert.doesNotThrow(() => bookingRules.assertCanCheckIn(booking, { id: 'org1', role: 'organizer' }));
  assert.doesNotThrow(() => bookingRules.assertCanCheckIn({ ...booking, status: 'attended' }, { id: 'org1', role: 'organizer' }));
  assert.throws(() => bookingRules.assertCanCheckIn(booking, { id: 'donor1', role: 'donor' }), /Only the organizer/);
  assert.throws(() => bookingRules.assertCanCheckIn(booking, { id: 'org2', role: 'organizer' }), /Only the organizer/);
  assert.throws(() => bookingRules.assertCanCheckIn({ ...booking, status: 'cancelled' }, { id: 'org1', role: 'organizer' }), /cannot be checked in/);
});

check('SR18', 'booking statistics and tomorrow helper', () => {
  const bookings = [
    { driveId: 'd1', status: 'confirmed' },
    { driveId: 'd1', status: 'attended' },
    { driveId: 'd1', status: 'no_show' },
    { driveId: 'd1', status: 'cancelled' },
    { driveId: 'd2', status: 'confirmed' }
  ];
  assert.deepEqual(bookingRules.countStats(bookings, 'd1'),
    { booked: 3, confirmed: 1, attended: 1, noShow: 1, cancelled: 1, total: 4 });
  assert.equal(bookingRules.tomorrow(), futureDate(1));
});

check('SR19', 'email: Resend first, Brevo fallback, sender parsed, templates escaped', async () => {
  const { setEnv } = require('../../common/shared/config');
  const { sendEmail, parseSender } = require('../service/external/email');
  const templates = require('../service/services/templates');
  const realFetch = globalThis.fetch;
  const calls = [];
  let replies = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), headers: options.headers, body: JSON.parse(options.body) });
    const [status, body] = replies.shift();
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  };
  setEnv({ TEST_MODE: '0', EMAIL_MODE: 'live', BREVO_API_KEY: 'brevo-test', RESEND_API_KEY: 'resend-test',
    EMAIL_FROM: 'Blood Drive <team@example.org>' });
  const message = { to: 'donor@example.org', name: 'Donor', subject: 'Hello', html: '<p>Hi</p>', text: 'Hi' };
  try {
    replies = [[200, { id: 'resend-1' }]];
    const viaResend = await sendEmail(message);
    assert.deepEqual(viaResend, { status: 'sent', provider: 'resend', messageId: 'resend-1' });
    assert.equal(calls[0].url, 'https://api.resend.com/emails');
    assert.equal(calls[0].headers.authorization, 'Bearer resend-test');
    assert.equal(calls[0].body.from, 'Blood Drive <team@example.org>');
    assert.deepEqual(calls[0].body.to, ['donor@example.org']);
    assert.equal(calls[0].body.text, 'Hi');

    calls.length = 0;
    replies = [[403, { message: 'testing mode' }], [201, { messageId: 'brevo-1' }]];
    const viaBrevo = await sendEmail(message);
    assert.deepEqual(viaBrevo, { status: 'sent', provider: 'brevo', messageId: 'brevo-1' });
    assert.deepEqual(calls.map((call) => new URL(call.url).host), ['api.resend.com', 'api.brevo.com']);
    assert.equal(calls[1].headers['api-key'], 'brevo-test');
    assert.deepEqual(calls[1].body.sender, { name: 'Blood Drive', email: 'team@example.org' });

    replies = [[403, { message: 'testing mode' }], [401, { message: 'Key not found' }]];
    await assert.rejects(sendEmail(message), /Resend returned 403.*\|.*Brevo returned 401/);
  } finally {
    globalThis.fetch = realFetch;
    setEnv(null);
  }

  assert.deepEqual(parseSender('team@example.org'), { name: 'Blood Donation Drive', email: 'team@example.org' });
  const mail = templates.confirmation({
    id: 'b1', donorName: '<b>Eve</b>', driveTitle: 'Drive', driveDate: '2026-12-01',
    startTime: '09:00', endTime: '10:00', venue: 'Hall', area: 'Maadi', city: 'Cairo'
  });
  assert.match(mail.html, /&lt;b&gt;Eve&lt;\/b&gt;/);
  assert.doesNotMatch(mail.html, /<b>Eve/);
  assert.match(mail.html, /Hall, Maadi, Cairo/);
  assert.match(mail.text, /Hall, Maadi, Cairo/);
});
