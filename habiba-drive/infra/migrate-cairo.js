'use strict';

const { createStore } = require('../../common/shared/store');
const { setStore } = require('../../common/shared/context');
const { geocode } = require('../service/external/geo');
const { CITY, CAIRO_AREAS, canonicalArea, locate, withinCairo } = require('../service/services/driveRules');

const dryRun = process.argv.includes('--dry-run');
const relocate = process.argv.includes('--relocate');
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

(async () => {
  const store = setStore(createStore());
  await store.init();
  const drives = (await store.all('bdo_drives')).sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  const bookings = await store.all('bdo_bookings');
  let moved = 0;

  for (const [index, drive] of drives.entries()) {
    const area = canonicalArea(drive.area);
    if (!relocate && drive.city === CITY && area && withinCairo(drive)) continue;
    const newArea = area || CAIRO_AREAS[index % CAIRO_AREAS.length];
    const next = { venue: drive.venue, area: newArea, city: CITY };
    console.log(`${dryRun ? 'would move' : 'moving'} ${drive.id} "${drive.title}": ${drive.city || '?'} -> ${newArea}, ${CITY}`);
    if (dryRun) { moved += 1; continue; }

    const point = await locate(next, geocode);
    await pause(1100);
    await store.update('bdo_drives', drive.id, {
      city: CITY,
      area: newArea,
      lat: point.lat,
      lon: point.lon,
      locationLabel: point.label
    });
    for (const booking of bookings.filter((row) => row.driveId === drive.id)) {
      await store.update('bdo_bookings', booking.id, { city: CITY, area: newArea });
    }
    moved += 1;
  }

  console.log(`${dryRun ? 'Dry run: ' : ''}${moved} of ${drives.length} drive(s) ${dryRun ? 'need moving' : 'moved'} to ${CITY}.`);
  if (store.close) store.close();
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
