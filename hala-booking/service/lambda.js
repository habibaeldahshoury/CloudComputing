'use strict';

const serverless = require('serverless-http');
const { createStore } = require('../../common/shared/store');
const { setStore } = require('../../common/shared/context');
const { createApp } = require('./app');

let storeReady = null;
let handlerReady = null;

async function ensureStore() {
  if (!storeReady) {
    storeReady = (async () => {
      const store = createStore({ driver: 'dynamo' });
      await store.init();
      setStore(store);
      return store;
    })().catch((error) => {
      storeReady = null;
      throw error;
    });
  }
  return storeReady;
}

function scheduledEvent(event) {
  return Boolean(event && event.source === 'aws.events' && event['detail-type'] === 'Scheduled Event');
}

exports.handler = async (event, context) => {
  await ensureStore();
  if (scheduledEvent(event)) {
    const { sendForDate } = require('./controllers/reminders');
    const { tomorrow } = require('./services/bookingRules');
    const date = (event.detail && event.detail.date) || tomorrow();
    return sendForDate(date);
  }
  if (!handlerReady) handlerReady = Promise.resolve(serverless(createApp()));
  return (await handlerReady)(event, context);
};
