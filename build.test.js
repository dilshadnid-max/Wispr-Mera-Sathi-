'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

// The browser bundle and the single-file build must always match the source files.
const r = spawnSync(process.execPath, [path.join(__dirname, 'build-engine.js'), '--check'], { encoding: 'utf8' });
assert.equal(r.status, 0, 'Built files are stale. Run: node build-engine.js\n' + r.stderr);
console.log('  ok  public/engine.js and dist/mera-saathi.html match the source');
