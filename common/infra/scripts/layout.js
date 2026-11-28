'use strict';

const path = require('node:path');

const root = path.resolve(__dirname, '../../..');

const SERVICE_DIRS = {
  drive: 'habiba-drive/service',
  donor: 'tasneem-donor/service',
  booking: 'hala-booking/service'
};

const FRONTEND_DIRS = ['common/frontend', 'habiba-drive/frontend', 'tasneem-donor/frontend', 'hala-booking/frontend'];

function serviceDir(service) {
  return path.join(root, SERVICE_DIRS[service]);
}

module.exports = { root, SERVICE_DIRS, FRONTEND_DIRS, serviceDir };
