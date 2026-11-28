'use strict';

const TABLES = Object.freeze([
  'bdo_drives',
  'bdo_slots',
  'bdo_reports',
  'bdo_users',
  'bdo_donors',
  'bdo_donations',
  'bdo_bookings',
  'bdo_reminders',
  'bdo_geocodes'
]);

function assertTable(table) {
  if (!TABLES.includes(table)) throw new Error(`Unknown table: ${table}`);
  return table;
}

module.exports = { TABLES, assertTable };
