#!/usr/bin/env node
/**
 * Return one page of indexes from a large shuffle. Algorithm (from working reference):
 * 1. Divide the set 1..N into piles (chunks) of PILESIZE (10000).
 * 2. Each page is one stripe from every pile (stripe 0 from pile 0, stripe 0 from pile 1, ...).
 * 3. Chunk size (PILESIZE) and stripe size are derived from total N so page count and page size
 *    are determined by the geometry.
 * 4. The stripe's values are shuffled with mulberry32 + splice (deterministic given seed).
 * Seed in .dsoul/large_shuffle/seed.txt. Output is 1-based indexes.
 *
 * Usage: node page.js <maxIndex> [pageIndex]
 *   maxIndex   - deck size N (1 to 100_000_000)
 *   pageIndex  - 0-based page (stripe) number (default 0)
 * Output: JSON array of 1-based indexes for that page.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SEED_DIR = '.dsoul/large_shuffle';
const SEED_FILE = path.join(SEED_DIR, 'seed.txt');
const MAX_DECK = 100_000_000;
const PILESIZE = 10000;

function ensureSeed(rootDir) {
  const seedPath = path.join(rootDir, SEED_FILE);
  const seedDir = path.join(rootDir, SEED_DIR);
  if (fs.existsSync(seedPath)) {
    const s = fs.readFileSync(seedPath, 'utf8').trim();
    const n = parseInt(s, 10);
    if (Number.isNaN(n) || !Number.isSafeInteger(n)) {
      process.stderr.write('Error: invalid seed in ' + SEED_FILE + '\n');
      process.exit(1);
    }
    return n >>> 0;
  }
  if (!fs.existsSync(seedDir)) {
    fs.mkdirSync(seedDir, { recursive: true });
  }
  const seed = crypto.randomBytes(4).readUInt32LE(0);
  fs.writeFileSync(seedPath, String(seed), 'utf8');
  return seed;
}

function mulberry32(a) {
  let t = (a + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * Build ordered data: split 1..N into piles of PILESIZE, then each page is one stripe
 * from every pile. Stripe size is derived so we get roughly even pages.
 */
function getPage(startMs, seed, total, pageIndex) {
  if (total < 1 || total > MAX_DECK) {
    process.stderr.write('Error: maxIndex must be 1 to ' + MAX_DECK + '\n');
    process.exit(1);
  }

  const fullPiles = Math.max(1, Math.floor(total / PILESIZE));
  const stripeSize = Math.floor(PILESIZE / fullPiles);
  const piles = Math.ceil(total / PILESIZE);
  const numStripes = stripeSize > 0 ? Math.ceil(PILESIZE / stripeSize) : 1;

  if (pageIndex < 0 || pageIndex >= numStripes) {
    process.stdout.write(JSON.stringify([]) + '\n');
    process.stdout.write('Execution time: ' + (Date.now() - startMs) + ' ms\n');
    return;
  }

  function getStripe(pile, stripe) {
    const pileStart = pile * PILESIZE;
    const pileEnd = Math.min((pile + 1) * PILESIZE - 1, total - 1);
    const pileLen = pileEnd - pileStart + 1;
    if (pileLen <= 0) return [0, -1];
    const stripeStartInPile = stripe * stripeSize;
    if (stripeStartInPile >= pileLen) return [0, -1];
    const stripeEndInPile = Math.min((stripe + 1) * stripeSize, pileLen) - 1;
    return [pileStart + stripeStartInPile, pileStart + stripeEndInPile];
  }

  function getAggregateStripe(stripe) {
    const compressedResults = [];
    for (let pile_ct = 0; pile_ct < piles; pile_ct++) {
      compressedResults.push(getStripe(pile_ct, stripe));
    }
    return compressedResults;
  }

  function expandStripe(aggregateStripe) {
    const retVal = [];
    for (const [start, end] of aggregateStripe) {
      if (end < start) continue;
      for (let i = start; i <= end; i++) retVal.push(i + 1);
    }
    return retVal;
  }

  let dealDeck = expandStripe(getAggregateStripe(pageIndex));
  if (dealDeck.length === 0) {
    process.stdout.write(JSON.stringify([]) + '\n');
    process.stdout.write('Execution time: ' + (Date.now() - startMs) + ' ms\n');
    return;
  }

  const shuffledDeck = [];
  const seedHash = seed;
  let dl = dealDeck.length;
  for (let j = 0; j < dl; j++) {
    const index = Math.floor(
      mulberry32(dealDeck.length + seedHash) * dealDeck.length
    );
    shuffledDeck.push(dealDeck[index]);
    dealDeck.splice(index, 1);
  }

  process.stdout.write(JSON.stringify(shuffledDeck) + '\n');
  process.stdout.write('Execution time: ' + (Date.now() - startMs) + ' ms\n');
}

function main() {
  const startMs = Date.now();
  const rootDir = process.cwd();
  const maxIndex = parseInt(process.argv[2], 10);
  const pageIndex = parseInt(process.argv[3], 10) || 0;

  if (process.argv[2] === undefined || Number.isNaN(maxIndex)) {
    process.stderr.write('Usage: node page.js <maxIndex> [pageIndex]\n');
    process.exit(1);
  }
  if (maxIndex < 1 || maxIndex > MAX_DECK) {
    process.stderr.write('Error: maxIndex must be 1 to ' + MAX_DECK + '\n');
    process.exit(1);
  }
  if (pageIndex < 0 || Number.isNaN(pageIndex)) {
    process.stderr.write('Error: pageIndex must be >= 0\n');
    process.exit(1);
  }

  const seed = ensureSeed(rootDir);
  getPage(startMs, seed, maxIndex, pageIndex);
}

main();
