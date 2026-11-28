'use strict';

const express = require('express');
const cors = require('cors');
const { config } = require('../../common/shared/config');
const { corsHeaders } = require('../../common/shared/http');
const { mountExpress, normalizeServerlessBody } = require('../../common/shared/router');
const routes = require('./routes');

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
    next();
  });
  app.use((req, res, next) => {
    const headers = corsHeaders(req.headers.origin);
    for (const [key, value] of Object.entries(headers)) res.set(key, value);
    next();
  });
  app.use(cors({ origin: config().corsOrigins.split(',').map((item) => item.trim()) }));
  app.use(normalizeServerlessBody);
  app.use(express.json({ limit: '20kb' }));
  app.get('/', (req, res) => res.json({ service: 'drive', ok: true }));
  return mountExpress(app, routes);
}

module.exports = { createApp };
