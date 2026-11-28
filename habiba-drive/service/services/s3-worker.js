'use strict';

async function saveReportSnapshot(report) {
  return { storage: 'database', location: `report:${report.id || report.driveId}` };
}

module.exports = { saveReportSnapshot };
