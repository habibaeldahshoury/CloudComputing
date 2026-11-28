'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { root, FRONTEND_DIRS } = require('./layout');

const SITE_FILES = new Set(['.html', '.css', '.js']);

function copySite(from, to) {
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const source = path.join(from, entry.name);
    const target = path.join(to, entry.name);
    if (entry.isDirectory()) {
      copySite(source, target);
    } else if (SITE_FILES.has(path.extname(entry.name))) {
      fs.mkdirSync(to, { recursive: true });
      fs.copyFileSync(source, target);
    }
  }
}

function buildWeb(outDir = path.join(root, 'dist', 'web')) {
  fs.rmSync(outDir, { recursive: true, force: true });
  for (const dir of FRONTEND_DIRS) copySite(path.join(root, dir), path.join(outDir, dir));
  fs.renameSync(path.join(outDir, 'common', 'frontend', 'index.html'), path.join(outDir, 'index.html'));
  fs.copyFileSync(path.join(root, 'common', 'frontend', '_headers'), path.join(outDir, '_headers'));
  return outDir;
}

if (require.main === module) {
  const out = buildWeb(process.argv[2] ? path.resolve(process.argv[2]) : undefined);
  console.log(`Website built: ${path.relative(root, out)}`);
}

module.exports = { buildWeb };
