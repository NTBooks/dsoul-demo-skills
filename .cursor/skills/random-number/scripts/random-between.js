#!/usr/bin/env node
/**
 * Cryptographically secure random integer between min and max (inclusive).
 * Usage: node random-between.js <min> <max>
 * Author: DSoul.org
 */

const crypto = require('crypto');

const min = parseInt(process.argv[2], 10);
const max = parseInt(process.argv[3], 10);

if (process.argv[2] === undefined || process.argv[3] === undefined) {
  process.stderr.write('Usage: node random-between.js <min> <max>\n');
  process.exit(1);
}

if (Number.isNaN(min) || Number.isNaN(max)) {
  process.stderr.write('Error: min and max must be integers.\n');
  process.exit(1);
}

if (min > max) {
  process.stderr.write('Error: min must be less than or equal to max.\n');
  process.exit(1);
}

if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max)) {
  process.stderr.write('Error: min and max must be safe integers.\n');
  process.exit(1);
}

const n = crypto.randomInt(min, max + 1);
process.stdout.write(String(n) + '\n');
