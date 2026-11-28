'use strict';

const assert = require('node:assert/strict');
const { setupTestEnv, futureDate } = require('../../common/tests/helpers/env');
const { check } = require('../../common/tests/helpers/harness');

setupTestEnv('rules-drive');

const driveRules = require('../service/services/driveRules');

check('SR01', 'drive validation accepts and normalises a valid drive', async () => {
  const input = driveRules.validateDriveInput({
    title: '  Community Drive  ',
    venue: '  City Hall ',
    city: ' cairo ',
    area: ' nasr city ',
    date: futureDate(7),
    description: '  Bring ID '
  });
  assert.equal(input.title, 'Community Drive');
  assert.equal(input.venue, 'City Hall');
  assert.equal(input.city, 'Cairo');
  assert.equal(input.area, 'Nasr City');
  assert.equal(input.description, 'Bring ID');
  const noCity = driveRules.validateDriveInput({ title: 'Drive', venue: 'Hall', area: 'Maadi', date: futureDate(7) });
  assert.equal(noCity.city, 'Cairo');
  assert.equal(driveRules.placeFor(noCity), 'Hall, Cairo, Egypt');
  for (const area of driveRules.CAIRO_AREAS) assert.ok(driveRules.withinCairo(driveRules.areaCentre(area)), area);
  assert.equal(driveRules.withinCairo({ lat: 29.37, lon: 47.98 }), false);
  const inCairo = { lat: 29.9650, lon: 31.2600, label: 'Hall, Maadi' };
  assert.equal(await driveRules.locate(noCity, async () => inCairo), inCairo);
  assert.equal((await driveRules.locate(noCity, async () => ({ lat: 29.37, lon: 47.98 }))).source, 'area-centre');
  assert.deepEqual(await driveRules.locate(noCity, async () => null), driveRules.areaCentre('Maadi'));
});

check('SR02', 'drive validation rejects bad title, date, description, city and area', () => {
  const base = { title: 'Valid Drive', venue: 'City Hall', city: 'Cairo', area: 'Zamalek', date: futureDate(7) };
  assert.throws(() => driveRules.validateDriveInput({ ...base, city: 'Kuwait City' }), /only be held in Cairo/);
  assert.throws(() => driveRules.validateDriveInput({ ...base, area: 'Salmiya' }), /area must be one of/);
  assert.throws(() => driveRules.validateDriveInput({ ...base, area: undefined }), /area must be one of/);
  assert.throws(() => driveRules.validateDriveInput({ ...base, title: 'ab' }), /title must be 3-120/);
  assert.throws(() => driveRules.validateDriveInput({ ...base, date: '2026-02-30' }), /date must be a valid date/);
  assert.throws(() => driveRules.validateDriveInput({ ...base, description: 'x'.repeat(1001) }), /description is too long/);
});

check('SR03', 'slot validation accepts ranges and rejects bad times/capacity', () => {
  assert.deepEqual(driveRules.validateSlotInput({ startTime: '09:00', endTime: '11:30', capacity: '4' }),
    { startTime: '09:00', endTime: '11:30', capacity: 4 });
  assert.throws(() => driveRules.validateSlotInput({ startTime: '25:00', endTime: '26:00', capacity: 4 }), /Times must be HH:MM/);
  assert.throws(() => driveRules.validateSlotInput({ startTime: '11:00', endTime: '11:00', capacity: 4 }), /End time must be after/);
  assert.throws(() => driveRules.validateSlotInput({ startTime: '09:00', endTime: '11:00', capacity: 0 }), /capacity must be an integer/);
});

check('SR04', 'slot overlap detection ignores non-overlaps and honours ignoreId', () => {
  const slots = [{ id: 's1', startTime: '09:00', endTime: '11:00' }];
  assert.doesNotThrow(() => driveRules.assertNoOverlap(slots, { startTime: '11:00', endTime: '12:00' }));
  assert.throws(() => driveRules.assertNoOverlap(slots, { startTime: '10:30', endTime: '12:00' }), /Time overlaps with slot 09:00-11:00/);
  assert.doesNotThrow(() => driveRules.assertNoOverlap(slots, { startTime: '10:00', endTime: '12:00' }, 's1'));
});

check('SR05', 'drive filters apply city, area, status and date range', () => {
  const drives = [
    { id: 'd1', city: 'Cairo', area: 'Maadi', status: 'scheduled', date: '2026-12-01' },
    { id: 'd2', city: 'Cairo', area: 'Heliopolis', status: 'completed', date: '2026-12-10' },
    { id: 'd3', city: 'Cairo', area: 'Maadi', status: 'scheduled', date: '2026-11-01' }
  ];
  assert.deepEqual(driveRules.filterDrives(drives, { city: 'cairo' }).map((d) => d.id), ['d1', 'd2', 'd3']);
  assert.deepEqual(driveRules.filterDrives(drives, { area: 'maadi' }).map((d) => d.id), ['d1', 'd3']);
  assert.throws(() => driveRules.filterDrives(drives, { area: 'Salmiya' }), /area must be one of/);
  assert.deepEqual(driveRules.filterDrives(drives, { status: 'scheduled' }).map((d) => d.id), ['d1', 'd3']);
  assert.deepEqual(driveRules.filterDrives(drives, { dateFrom: '2026-12-01', dateTo: '2026-12-10' }).map((d) => d.id), ['d1', 'd2']);
  assert.throws(() => driveRules.filterDrives(drives, { status: 'unknown' }), /status filter is not valid/);
});

check('SR06', 'nearby filter uses haversine distance and radius', () => {
  const drives = [
    { id: 'near', lat: 30.0444, lon: 31.2357 },
    { id: 'far', lat: 31.2001, lon: 29.9187 },
    { id: 'unknown', lat: null, lon: null }
  ];
  const result = driveRules.filterNear(drives, { lat: 30.0444, lon: 31.2357 }, 10);
  assert.deepEqual(result.map((d) => d.id), ['near']);
  assert.ok(result[0].distanceKm >= 0 && result[0].distanceKm < 1);
  assert.throws(() => driveRules.filterNear(drives, { lat: 30.0444, lon: 31.2357 }, 600), /radius must be between 1 and 500/);
});

check('SR07', 'report build computes rates from booking stats', () => {
  const report = driveRules.buildReport(
    { id: 'drv1', title: 'Drive', date: futureDate(1) },
    [{ capacity: 6 }, { capacity: 4 }],
    { booked: 5, attended: 3, noShow: 1, cancelled: 1 }
  );
  assert.equal(report.capacity, 10);
  assert.equal(report.slots, 2);
  assert.equal(report.fillRate, 50);
  assert.equal(report.turnoutRate, 60);
  assert.equal(report.noShowRate, 20);
  assert.equal(report.driveId, 'drv1');
});

check('SR08', 'drive ownership, editability and existence guards throw correctly', () => {
  const drive = { id: 'drv1', organizerId: 'org1', status: 'scheduled' };
  assert.doesNotThrow(() => driveRules.assertOwner(drive, { id: 'org1' }));
  assert.throws(() => driveRules.assertOwner(drive, { id: 'org2' }), /Only the organizer/);
  assert.throws(() => driveRules.assertEditable({ ...drive, status: 'cancelled' }), /cannot be edited/);
  assert.throws(() => driveRules.requireDrive(null), /Drive not found/);
  assert.equal(driveRules.requireDrive(drive), drive);
});
