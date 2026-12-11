#!/usr/bin/env node
// Enforces the strict open-source boundary for @worshipframes/engine:
// 1. Every .ts file in src/ carries an Apache-2.0 SPDX header on line 1
// 2. No browser storage, location, or network API calls inside src/
// 3. Keep the engine independent of applications and sibling packages

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'src');
const errors = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith('.ts')) {
      const rel = path.relative(root, full);
      const text = fs.readFileSync(full, 'utf8');
      if (!text.startsWith('// SPDX-License-Identifier: Apache-2.0')) {
        errors.push(`${rel}: missing Apache-2.0 SPDX header on line 1`);
      }
      if (/apps\/|@worshipframes\/(?!engine\b)/.test(text)) {
        errors.push(`${rel}: forbidden application or sibling package reference`);
      }
      if (/\blocalStorage\b|\bsessionStorage\b|\bwindow\.location\b|\bfetch\s*\(|\bXMLHttpRequest\b|\bWebSocket\b|\bsendBeacon\b|\bdocument\.cookie\b|\bprocess\.env\b/.test(text)) {
        errors.push(`${rel}: forbidden storage/location/network/env access`);
      }
    }
  }
}

walk(srcDir);
if (errors.length > 0) {
  console.error('Engine boundary check FAILED:');
  for (const e of errors) console.error('  -', e);
  process.exit(1);
}
console.log('Engine boundary check PASSED.');
