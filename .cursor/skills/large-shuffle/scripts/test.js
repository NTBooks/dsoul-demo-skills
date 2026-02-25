#!/usr/bin/env node
/**
 * Verify the large-shuffle seed by shuffling 1..1000 with the skill, then checking:
 * - No duplicates (set has 1000 elements, all in 1..1000)
 * - Uniform distribution (chi-square on 10 deciles; expected 100 per bin)
 *
 * Run from project root: node .cursor/skills/large-shuffle/scripts/test.js
 * Exit 0 = pass, 1 = fail.
 */

const path = require('path');
const { execSync } = require('child_process');

const TEST_N = 1000;
const PAGE_INDEX = 0;
const NUM_BINS = 10;
const EXPECTED_PER_BIN = TEST_N / NUM_BINS; // 100
const CHI2_CRITICAL_9DF = 16.92; // p=0.05, df=9 (reject uniformity if chi2 > this)

function runShuffle() {
  const scriptPath = path.join(__dirname, 'page.js');
  const cwd = process.cwd();
  const out = execSync(`node "${scriptPath}" ${TEST_N} ${PAGE_INDEX}`, {
    encoding: 'utf8',
    cwd,
  });
  return JSON.parse(out.trim());
}

function checkNoDuplicates(arr) {
  const len = arr.length;
  const set = new Set(arr);
  const inRange = arr.every((v) => Number.isInteger(v) && v >= 1 && v <= TEST_N);
  const noDupes = set.size === TEST_N && len === TEST_N;
  return { ok: noDupes && inRange, len, unique: set.size, inRange };
}

function chiSquareUniform(arr) {
  const bins = Array(NUM_BINS).fill(0);
  for (const v of arr) {
    const bin = Math.min(Math.floor((v - 1) / (TEST_N / NUM_BINS)), NUM_BINS - 1);
    bins[bin]++;
  }
  let chi2 = 0;
  for (let i = 0; i < NUM_BINS; i++) {
    const diff = bins[i] - EXPECTED_PER_BIN;
    chi2 += (diff * diff) / EXPECTED_PER_BIN;
  }
  return { chi2, bins, uniform: chi2 < CHI2_CRITICAL_9DF };
}

function main() {
  console.log('Large-shuffle seed verification (shuffle 1..1000, then validate)\n');

  let arr;
  try {
    arr = runShuffle();
  } catch (e) {
    console.error('Failed to run page.js:', e.message);
    process.exit(1);
  }

  const dup = checkNoDuplicates(arr);
  const dist = chiSquareUniform(arr);

  console.log('1. No duplicates / valid range:');
  console.log(`   Length: ${dup.len}, Unique: ${dup.unique}, All in [1,1000]: ${dup.inRange}`);
  console.log(`   Result: ${dup.ok ? 'PASS' : 'FAIL'}\n`);

  console.log('2. Uniform distribution (chi-square on 10 deciles, expected 100 per bin):');
  console.log(`   Bin counts: ${dist.bins.join(', ')}`);
  console.log(`   Chi-square: ${dist.chi2.toFixed(2)} (critical p=0.05: ${CHI2_CRITICAL_9DF})`);
  console.log(`   Result: ${dist.uniform ? 'PASS (consistent with uniform)' : 'FAIL (reject uniformity)'}\n`);

  const passed = dup.ok && dist.uniform;
  console.log(passed ? 'Overall: PASS' : 'Overall: FAIL');
  process.exit(passed ? 0 : 1);
}

main();
