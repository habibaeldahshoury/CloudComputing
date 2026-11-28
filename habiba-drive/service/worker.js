'use strict';

import configModule from '../../common/shared/config.js';
import contextModule from '../../common/shared/context.js';
import neonModule from '../../common/shared/store/neon.js';
import routerModule from '../../common/shared/router.js';
import serviceClientModule from '../../common/shared/serviceClient.js';
import routes from './routes.js';

const { setEnv } = configModule;
const { setStore } = contextModule;
const { createNeonStore } = neonModule;
const { workerFetch } = routerModule;
const { setServiceBindings } = serviceClientModule;

let storePromise = null;
async function initialise(env) {
  if (!storePromise) {
    const store = createNeonStore(env.DATABASE_URL);
    storePromise = store.init().then(() => store).catch((error) => {
      storePromise = null;
      throw error;
    });
  }
  return storePromise;
}

export default {
  async fetch(request, env) {
    setEnv(env);
    setStore(await initialise(env));
    setServiceBindings(env.BOOKING ? { booking: env.BOOKING } : null);
    return workerFetch(routes, request);
  }
};
