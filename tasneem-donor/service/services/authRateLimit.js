'use strict';

const { HttpError } = require('../../../common/shared/errors');

const attempts = new Map();
const LIMIT = 8;
const WINDOW_MS = 10 * 60 * 1000;

function check(key) {
  const now = Date.now();
  const recent = (attempts.get(key) || []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= LIMIT) {
    throw new HttpError(429, 'Too many attempts. Please wait 10 minutes and try again.', 'RATE_LIMIT');
  }
  recent.push(now);
  attempts.set(key, recent);
}

module.exports = { check };
