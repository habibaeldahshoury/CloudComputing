'use strict';

const esbuild = require('esbuild');
const path = require('node:path');
const fs = require('node:fs');

const { SERVICE_DIRS, serviceDir } = require('./layout');

(async () => {
  for (const service of ['drive', 'donor', 'booking']) {
    const outfile = path.join(serviceDir(service), 'dist', 'worker.js');
    fs.mkdirSync(path.dirname(outfile), { recursive: true });
    await esbuild.build({
      entryPoints: [path.join(serviceDir(service), 'worker.js')],
      outfile,
      bundle: true,
      minify: true,
      format: 'esm',
      platform: 'browser',
      target: 'es2022',
      plugins: service === 'drive' ? [{
        name: 'worker-s3-stub',
        setup(build) {
          build.onResolve({ filter: /(^|\/)s3(\.js)?$/ }, () => ({
            path: path.join(serviceDir('drive'), 'services', 's3-worker.js')
          }));
        }
      }] : [],
      logLevel: 'warning'
    });
    console.log(`Bundled ${service} worker -> ${SERVICE_DIRS[service]}/dist/worker.js`);
  }
})().catch((error) => { console.error(error); process.exit(1); });
